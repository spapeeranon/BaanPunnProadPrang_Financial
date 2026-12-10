import YahooFinance from 'yahoo-finance2';

let yfClient: InstanceType<typeof YahooFinance> | null = null;

function getYahooClient() {
  if (!yfClient) {
    yfClient = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
  }
  return yfClient;
}

export interface StockQuoteResult {
  querySymbol: string;
  price: number | null;
  currency: 'THB' | 'USD';
  source: string;
  asOf?: string;
  error?: string;
}

/**
 * Extracts a clean ticker from user-facing asset labels such as:
 * - "MSTR (MicroStrategy)" -> "MSTR"
 * - "PTT" (thai_stock) -> "PTT.BK"
 * - "BDMS.BK" -> "BDMS.BK"
 * - "VOO (S&P 500 ETF)" -> "VOO"
 */
export function resolveStockTicker(
  symbol: string,
  categoryId: string,
  explicitTicker?: string
): string {
  const raw = (explicitTicker?.trim() || symbol.trim()).toUpperCase();
  // Take first token before whitespace or opening parenthesis
  const tokenMatch = raw.match(/^([A-Z0-9.\-^]+)/);
  let base = tokenMatch ? tokenMatch[1] : raw;

  if (categoryId === 'thai_stock' && base && !base.endsWith('.BK')) {
    base = `${base}.BK`;
  }
  return base;
}

export async function fetchUsdToThbRate(): Promise<{
  rate: number;
  source: string;
  asOf: string;
} | null> {
  const nowIso = new Date().toISOString();

  // 1. Primary: Yahoo Finance THB=X
  try {
    const yf = getYahooClient();
    const quote = await yf.quote('THB=X');
    const rate = quote?.regularMarketPrice;
    if (typeof rate === 'number' && rate > 0) {
      return {
        rate: Number(rate.toFixed(2)),
        source: 'Yahoo Finance (THB=X)',
        asOf: quote.regularMarketTime
          ? new Date(quote.regularMarketTime).toISOString()
          : nowIso,
      };
    }
  } catch {
    // Fall through to secondary source
  }

  // 2. Fallback: CoinGecko Tether (USDT) -> THB
  try {
    const res = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=thb',
      { cache: 'no-store', signal: AbortSignal.timeout(6000) }
    );
    if (res.ok) {
      const data = await res.json();
      const rate = data?.tether?.thb;
      if (typeof rate === 'number' && rate > 0) {
        return {
          rate: Number(rate.toFixed(2)),
          source: 'CoinGecko (USD/THB)',
          asOf: nowIso,
        };
      }
    }
  } catch {
    // Fall through
  }

  // 3. Fallback: Open Exchange Rate API
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const data = await res.json();
      const rate = data?.rates?.THB;
      if (typeof rate === 'number' && rate > 0) {
        return {
          rate: Number(rate.toFixed(2)),
          source: 'ExchangeRate API (USD/THB)',
          asOf: nowIso,
        };
      }
    }
  } catch {
    // Give up gracefully
  }

  return null;
}

export async function fetchStockQuotes(
  tickers: string[]
): Promise<Map<string, StockQuoteResult>> {
  const resultMap = new Map<string, StockQuoteResult>();
  const uniqueTickers = Array.from(new Set(tickers.filter(Boolean)));
  if (uniqueTickers.length === 0) return resultMap;

  const yf = getYahooClient();

  const processQuote = (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const q = raw as {
      symbol?: string;
      regularMarketPrice?: number;
      currency?: string;
      regularMarketTime?: Date | number | string;
    };
    if (!q.symbol) return;
    const sym = q.symbol.toUpperCase();
    const price = q.regularMarketPrice;
    const currency: 'THB' | 'USD' =
      q.currency?.toUpperCase() === 'THB' || sym.endsWith('.BK') ? 'THB' : 'USD';

    if (typeof price === 'number' && !isNaN(price) && price > 0) {
      resultMap.set(sym, {
        querySymbol: sym,
        price: Number(price.toFixed(2)),
        currency,
        source: 'Yahoo Finance',
        asOf: q.regularMarketTime
          ? new Date(q.regularMarketTime).toISOString()
          : undefined,
      });
    }
  };

  try {
    const batch = await yf.quote(uniqueTickers);
    const list = Array.isArray(batch) ? batch : [batch];
    list.forEach((q) => {
      if (q) processQuote(q);
    });
  } catch {
    // If batch fails (e.g., one invalid symbol), fall back to per-symbol quotes
    await Promise.all(
      uniqueTickers.map(async (sym) => {
        try {
          const single = await yf.quote(sym);
          if (single) processQuote(single);
        } catch (err) {
          resultMap.set(sym, {
            querySymbol: sym,
            price: null,
            currency: sym.endsWith('.BK') ? 'THB' : 'USD',
            source: 'Yahoo Finance',
            error: err instanceof Error ? err.message : 'ไม่พบราคาหุ้น',
          });
        }
      })
    );
  }

  for (const sym of uniqueTickers) {
    if (!resultMap.has(sym)) {
      resultMap.set(sym, {
        querySymbol: sym,
        price: null,
        currency: sym.endsWith('.BK') ? 'THB' : 'USD',
        source: 'Yahoo Finance',
        error: `ไม่พบข้อมูลราคาสำหรับ ${sym}`,
      });
    }
  }

  return resultMap;
}
