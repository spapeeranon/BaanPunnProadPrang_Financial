import { NextRequest, NextResponse } from 'next/server';
import { CurrencyCode } from '@/types/finance';
import {
  fetchStockQuotes,
  fetchUsdToThbRate,
  resolveStockTicker,
} from '@/lib/marketData/stocks';
import {
  fetchCryptoPrices,
  resolveCryptoTicker,
} from '@/lib/marketData/crypto';
import {
  fetchThaiFundNavs,
  resolveThaiFundCode,
} from '@/lib/marketData/thaiFunds';

export const dynamic = 'force-dynamic';

export interface MarketPriceRequestItem {
  id?: number;
  symbol: string;
  ticker?: string;
  categoryId: string;
  currency: CurrencyCode;
}

export interface MarketPriceItemResponse {
  id?: number;
  symbol: string;
  resolvedTicker: string;
  price: number | null;
  currency: CurrencyCode;
  source: string;
  asOf?: string;
  error?: string;
}

const CRYPTO_CATEGORY_IDS = new Set(['btc', 'other_crypto']);
const THAI_FUND_CATEGORY_IDS = new Set(['mutual_fund', 'rmf', 'ssf']);

function classifyItem(item: MarketPriceRequestItem): 'crypto' | 'thai_fund' | 'stock' {
  if (CRYPTO_CATEGORY_IDS.has(item.categoryId)) return 'crypto';
  if (THAI_FUND_CATEGORY_IDS.has(item.categoryId)) return 'thai_fund';
  return 'stock';
}

async function resolveMarketPrices(
  items: MarketPriceRequestItem[],
  includeExchangeRate: boolean
) {
  const usdToThb = includeExchangeRate ? await fetchUsdToThbRate() : null;
  const effectiveUsdRate = usdToThb?.rate ?? 34.5;

  const stockTasks: Array<{ item: MarketPriceRequestItem; ticker: string }> = [];
  const cryptoTasks: Array<{ item: MarketPriceRequestItem; ticker: string }> = [];
  const fundTasks: Array<{ item: MarketPriceRequestItem; code: string }> = [];

  for (const item of items) {
    const kind = classifyItem(item);
    if (kind === 'crypto') {
      cryptoTasks.push({
        item,
        ticker: resolveCryptoTicker(item.symbol, item.categoryId, item.ticker),
      });
    } else if (kind === 'thai_fund') {
      fundTasks.push({
        item,
        code: resolveThaiFundCode(item.symbol, item.ticker),
      });
    } else {
      stockTasks.push({
        item,
        ticker: resolveStockTicker(item.symbol, item.categoryId, item.ticker),
      });
    }
  }

  const cryptoRequests = cryptoTasks.map((t) => ({
    ticker: t.ticker,
    currency: t.item.currency,
  }));
  if (includeExchangeRate) {
    cryptoRequests.push({ ticker: 'BTC', currency: 'USD' });
  }

  const [stockMap, cryptoMap, fundMap] = await Promise.all([
    fetchStockQuotes(stockTasks.map((t) => t.ticker)),
    fetchCryptoPrices(cryptoRequests, effectiveUsdRate),
    fetchThaiFundNavs(fundTasks.map((t) => t.code)),
  ]);

  const results: MarketPriceItemResponse[] = items.map((item) => {
    const kind = classifyItem(item);

    if (kind === 'crypto') {
      const ticker = resolveCryptoTicker(item.symbol, item.categoryId, item.ticker);
      const res = cryptoMap.get(`${ticker}:${item.currency}`);
      return {
        id: item.id,
        symbol: item.symbol,
        resolvedTicker: ticker,
        price: res?.price ?? null,
        currency: res?.currency ?? item.currency,
        source: res?.source ?? 'CoinGecko / Binance',
        asOf: res?.asOf,
        error: res?.error,
      };
    }

    if (kind === 'thai_fund') {
      const code = resolveThaiFundCode(item.symbol, item.ticker);
      const res = fundMap.get(code);
      return {
        id: item.id,
        symbol: item.symbol,
        resolvedTicker: res?.matchedCode || code,
        price: res?.price ?? null,
        currency: 'THB',
        source: res?.source ?? 'Thai Fund NAV',
        asOf: res?.asOf,
        error: res?.error,
      };
    }

    const ticker = resolveStockTicker(item.symbol, item.categoryId, item.ticker);
    const res = stockMap.get(ticker);
    return {
      id: item.id,
      symbol: item.symbol,
      resolvedTicker: ticker,
      price: res?.price ?? null,
      currency: res?.currency ?? item.currency,
      source: res?.source ?? 'Yahoo Finance',
      asOf: res?.asOf,
      error: res?.error,
    };
  });

  const fetchedAt = new Date().toISOString();
  const btcQuote = includeExchangeRate ? cryptoMap.get('BTC:USD') : undefined;
  const btcUsd =
    btcQuote && typeof btcQuote.price === 'number' && btcQuote.price > 0
      ? {
          price: btcQuote.price,
          source: btcQuote.source,
          asOf: btcQuote.asOf || fetchedAt,
        }
      : null;

  return {
    usdToThb,
    btcUsd,
    results,
    secApiConfigured: Boolean(process.env.SEC_API_KEY?.trim()),
    fetchedAt,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const items: MarketPriceRequestItem[] = Array.isArray(body?.items) ? body.items : [];
    const includeExchangeRate = body?.includeExchangeRate !== false;

    const payload = await resolveMarketPrices(items, includeExchangeRate);
    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'ไม่สามารถดึงราคาตลาดล่าสุดได้',
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = searchParams.get('symbol')?.trim() || '';
    const ticker = searchParams.get('ticker')?.trim() || undefined;
    const categoryId = searchParams.get('categoryId')?.trim() || 'us_stock';
    const currency = (searchParams.get('currency')?.toUpperCase() === 'USD'
      ? 'USD'
      : 'THB') as CurrencyCode;

    if (!symbol && !ticker) {
      const fetchedAt = new Date().toISOString();
      const usdToThb = await fetchUsdToThbRate();
      const effectiveUsdRate = usdToThb?.rate ?? 34.5;
      const cryptoMap = await fetchCryptoPrices(
        [{ ticker: 'BTC', currency: 'USD' }],
        effectiveUsdRate
      );
      const btcQuote = cryptoMap.get('BTC:USD');
      const btcUsd =
        btcQuote && typeof btcQuote.price === 'number' && btcQuote.price > 0
          ? {
              price: btcQuote.price,
              source: btcQuote.source,
              asOf: btcQuote.asOf || fetchedAt,
            }
          : null;

      return NextResponse.json({
        usdToThb,
        btcUsd,
        secApiConfigured: Boolean(process.env.SEC_API_KEY?.trim()),
        fetchedAt,
      });
    }

    const payload = await resolveMarketPrices(
      [{ symbol: symbol || ticker || '', ticker, categoryId, currency }],
      true
    );
    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'ไม่สามารถดึงราคาตลาดล่าสุดได้',
      },
      { status: 500 }
    );
  }
}
