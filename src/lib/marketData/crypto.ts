export interface CryptoPriceResult {
  ticker: string;
  price: number | null;
  currency: 'THB' | 'USD';
  source: string;
  asOf?: string;
  error?: string;
}

const SYMBOL_TO_COINGECKO_ID: Record<string, string> = {
  BTC: 'bitcoin',
  BITCOIN: 'bitcoin',
  ETH: 'ethereum',
  ETHEREUM: 'ethereum',
  SOL: 'solana',
  SOLANA: 'solana',
  BNB: 'binancecoin',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  AVAX: 'avalanche-2',
  DOT: 'polkadot',
  LINK: 'chainlink',
  MATIC: 'matic-network',
  POL: 'matic-network',
  SUI: 'sui',
  TON: 'the-open-network',
  ARB: 'arbitrum',
  OP: 'optimism',
  LTC: 'litecoin',
  USDT: 'tether',
  USDC: 'usd-coin',
};

/**
 * Extracts a standardized crypto ticker (e.g., BTC, SOL, ETH) from labels such as:
 * - "Bitcoin (BTC)" -> "BTC"
 * - "Bitcoin ออมรายเดือน" -> "BTC"
 * - "Solana (SOL)" -> "SOL"
 * - "ETH" -> "ETH"
 */
export function resolveCryptoTicker(
  symbol: string,
  categoryId: string,
  explicitTicker?: string
): string {
  const source = (explicitTicker?.trim() || symbol.trim()).toUpperCase();

  // Check parentheses first e.g. "Bitcoin (BTC)" -> "BTC"
  const parenMatch = source.match(/\(([A-Z0-9]{2,10})\)/);
  if (parenMatch) return parenMatch[1];

  // Check known keywords
  if (categoryId === 'btc' || source.includes('BITCOIN') || source.includes('BTC')) {
    return 'BTC';
  }
  if (source.includes('SOLANA') || source.includes('SOL')) return 'SOL';
  if (source.includes('ETHEREUM') || /\bETH\b/.test(source)) return 'ETH';

  // Fallback to first alphanumeric token
  const tokenMatch = source.match(/^([A-Z0-9]{2,10})/);
  return tokenMatch ? tokenMatch[1] : source;
}

export async function fetchCryptoPrices(
  requests: Array<{ ticker: string; currency: 'THB' | 'USD' }>,
  usdToThbRate: number
): Promise<Map<string, CryptoPriceResult>> {
  const results = new Map<string, CryptoPriceResult>();
  const uniqueTickers = Array.from(new Set(requests.map((r) => r.ticker).filter(Boolean)));
  if (uniqueTickers.length === 0) return results;

  const nowIso = new Date().toISOString();

  // 1. Try CoinGecko Public API for all known coin IDs in one batch request
  const cgIds = Array.from(
    new Set(
      uniqueTickers
        .map((t) => SYMBOL_TO_COINGECKO_ID[t])
        .filter((id): id is string => Boolean(id))
    )
  );

  let cgData: Record<string, { usd?: number; thb?: number }> = {};
  if (cgIds.length > 0) {
    try {
      const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        cgIds.join(',')
      )}&vs_currencies=usd,thb`;
      const res = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        cgData = await res.json();
      }
    } catch {
      // Will fall back to Binance below
    }
  }

  // Collect tickers still missing after CoinGecko
  const missingForBinance: string[] = [];

  for (const req of requests) {
    const key = `${req.ticker}:${req.currency}`;
    if (results.has(key)) continue;

    const cgId = SYMBOL_TO_COINGECKO_ID[req.ticker];
    const cgEntry = cgId ? cgData[cgId] : undefined;

    if (cgEntry) {
      const priceVal = req.currency === 'THB' ? cgEntry.thb : cgEntry.usd;
      if (typeof priceVal === 'number' && priceVal > 0) {
        results.set(key, {
          ticker: req.ticker,
          price: Number(priceVal.toFixed(2)),
          currency: req.currency,
          source: 'CoinGecko API',
          asOf: nowIso,
        });
        continue;
      }
    }

    if (!missingForBinance.includes(req.ticker)) {
      missingForBinance.push(req.ticker);
    }
  }

  // 2. Fallback / Generic ticker lookup via Binance Public API
  if (missingForBinance.length > 0) {
    await Promise.all(
      missingForBinance.map(async (ticker) => {
        const pair = `${ticker}USDT`;
        try {
          const res = await fetch(
            `https://api.binance.com/api/v3/ticker/price?symbol=${encodeURIComponent(pair)}`,
            { cache: 'no-store', signal: AbortSignal.timeout(6000) }
          );
          if (res.ok) {
            const json = await res.json();
            const usdPrice = parseFloat(json?.price);
            if (!isNaN(usdPrice) && usdPrice > 0) {
              for (const cur of ['USD', 'THB'] as const) {
                const key = `${ticker}:${cur}`;
                if (!results.has(key)) {
                  const finalPrice = cur === 'THB' ? usdPrice * usdToThbRate : usdPrice;
                  results.set(key, {
                    ticker,
                    price: Number(finalPrice.toFixed(2)),
                    currency: cur,
                    source: 'Binance API',
                    asOf: nowIso,
                  });
                }
              }
              return;
            }
          }
        } catch {
          // Handled below
        }

        for (const cur of ['USD', 'THB'] as const) {
          const key = `${ticker}:${cur}`;
          if (!results.has(key)) {
            results.set(key, {
              ticker,
              price: null,
              currency: cur,
              source: 'CoinGecko / Binance',
              error: `ไม่พบราคาคริปโตสำหรับ ${ticker}`,
            });
          }
        }
      })
    );
  }

  return results;
}
