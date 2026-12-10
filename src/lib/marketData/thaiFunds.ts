export interface ThaiFundNavResult {
  queryCode: string;
  matchedCode?: string;
  price: number | null;
  currency: 'THB';
  source: string;
  asOf?: string;
  error?: string;
}

interface PublicFundDirectoryEntry {
  fund_id: string;
  short_code: string;
  name_th?: string;
}

interface SecFundEntry {
  proj_id: string;
  proj_abbr_name: string;
}

// In-memory server caches to avoid hammering public/SEC fund directories
let publicFundCache: { fetchedAt: number; items: PublicFundDirectoryEntry[] } | null = null;
const PUBLIC_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

let secFundCache: { fetchedAt: number; map: Map<string, string> } | null = null;
const SEC_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

/**
 * Extracts Thai mutual fund code from labels such as:
 * - "SCBRMNDQ (RMF)" -> "SCBRMNDQ"
 * - "K-CHANGE-SSF" -> "K-CHANGE-SSF"
 * - "K-US500X-A" -> "K-US500X-A"
 * - "SCBS&P500" -> "SCBS&P500"
 */
export function resolveThaiFundCode(symbol: string, explicitTicker?: string): string {
  const raw = (explicitTicker?.trim() || symbol.trim()).toUpperCase();
  // Remove trailing descriptive parenthetical like " (RMF)" or " (SSF)"
  const stripped = raw.replace(/\s*\((RMF|SSF|THAIESG|TESG)\)\s*$/i, '').trim();
  const tokenMatch = stripped.match(/^([A-Z0-9&\-().]+)/);
  return tokenMatch ? tokenMatch[1] : stripped;
}

function normalizeFundKey(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9&]/g, '');
}

// =========================================================================
// TIER 1: Official SEC Thailand (ก.ล.ต.) Open API (when SEC_API_KEY is set)
// Docs: https://api-portal.sec.or.th/
// =========================================================================
async function getSecFundProjIdMap(apiKey: string): Promise<Map<string, string>> {
  if (secFundCache && Date.now() - secFundCache.fetchedAt < SEC_CACHE_TTL_MS) {
    return secFundCache.map;
  }

  const headers = { 'Ocp-Apim-Subscription-Key': apiKey };
  const map = new Map<string, string>();

  const amcRes = await fetch('https://api.sec.or.th/FundFactsheet/fund/amc', {
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!amcRes.ok) {
    throw new Error(`SEC AMC API responded with ${amcRes.status}`);
  }

  const amcs: Array<{ unique_id?: string }> = await amcRes.json();

  // Fetch fund lists per AMC in small concurrent batches
  const batchSize = 6;
  for (let i = 0; i < amcs.length; i += batchSize) {
    const slice = amcs.slice(i, i + batchSize);
    await Promise.all(
      slice.map(async (amc) => {
        if (!amc.unique_id) return;
        try {
          const res = await fetch(
            `https://api.sec.or.th/FundFactsheet/fund/amc/${encodeURIComponent(amc.unique_id)}`,
            { headers, cache: 'no-store', signal: AbortSignal.timeout(8000) }
          );
          if (!res.ok) return;
          const funds: SecFundEntry[] = await res.json();
          if (Array.isArray(funds)) {
            funds.forEach((f) => {
              if (f.proj_abbr_name && f.proj_id) {
                map.set(f.proj_abbr_name.toUpperCase(), f.proj_id);
                map.set(normalizeFundKey(f.proj_abbr_name), f.proj_id);
              }
            });
          }
        } catch {
          // Ignore individual AMC fetch errors
        }
      })
    );
  }

  secFundCache = { fetchedAt: Date.now(), map };
  return map;
}

async function fetchNavFromSecApi(
  code: string,
  apiKey: string
): Promise<ThaiFundNavResult | null> {
  try {
    const map = await getSecFundProjIdMap(apiKey);
    const upper = code.toUpperCase();
    const projId = map.get(upper) || map.get(normalizeFundKey(upper));
    if (!projId) return null;

    const headers = { 'Ocp-Apim-Subscription-Key': apiKey };
    const today = new Date();

    // Check up to 7 days back to handle weekends / Thai market holidays (204 No Content)
    for (let daysBack = 0; daysBack < 7; daysBack++) {
      const d = new Date(today);
      d.setDate(today.getDate() - daysBack);
      const navDate = d.toISOString().slice(0, 10);

      const res = await fetch(
        `https://api.sec.or.th/FundDailyInfo/${encodeURIComponent(projId)}/dailynav/${navDate}`,
        { headers, cache: 'no-store', signal: AbortSignal.timeout(6000) }
      );

      if (res.status === 200) {
        const json = await res.json();
        const navVal = Number(json?.last_val);
        if (!isNaN(navVal) && navVal > 0) {
          return {
            queryCode: code,
            matchedCode: upper,
            price: Number(navVal.toFixed(4)),
            currency: 'THB',
            source: 'SEC Thailand API (ก.ล.ต.)',
            asOf: json?.nav_date || navDate,
          };
        }
      }
    }
  } catch {
    // Fall back to public NAV directory below
  }
  return null;
}

// =========================================================================
// TIER 2: Public Daily Thai Mutual Fund NAV (Works out-of-the-box, no key)
// =========================================================================
async function getPublicFundDirectory(): Promise<PublicFundDirectoryEntry[]> {
  if (publicFundCache && Date.now() - publicFundCache.fetchedAt < PUBLIC_CACHE_TTL_MS) {
    return publicFundCache.items;
  }

  const res = await fetch('https://www.finnomena.com/fn3/api/fund/v2/public/funds', {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`Public Thai Fund directory responded with ${res.status}`);
  }
  const json = await res.json();
  const items: PublicFundDirectoryEntry[] = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];

  publicFundCache = { fetchedAt: Date.now(), items };
  return items;
}

function findMatchingPublicFund(
  code: string,
  directory: PublicFundDirectoryEntry[]
): PublicFundDirectoryEntry | undefined {
  const upper = code.toUpperCase();
  const norm = normalizeFundKey(upper);

  // 1. Exact short_code match
  const exact = directory.find((f) => (f.short_code || '').toUpperCase() === upper);
  if (exact) return exact;

  // 2. Class suffix match e.g. SCBRMNDQ -> SCBRMNDQ(A), K-US500X-A -> K-US500X-A(A)
  const classMatch = directory.find((f) => {
    const sc = (f.short_code || '').toUpperCase();
    return sc === `${upper}(A)` || sc === `${upper}-A` || sc.startsWith(`${upper}(`);
  });
  if (classMatch) return classMatch;

  // 3. Normalized alphanumeric match
  const normMatch = directory.find(
    (f) => normalizeFundKey(f.short_code || '') === norm
  );
  if (normMatch) return normMatch;

  return undefined;
}

async function fetchNavFromPublicSource(
  code: string,
  directory: PublicFundDirectoryEntry[]
): Promise<ThaiFundNavResult> {
  const entry = findMatchingPublicFund(code, directory);
  if (!entry) {
    return {
      queryCode: code,
      price: null,
      currency: 'THB',
      source: 'Thai Fund NAV',
      error: `ไม่พบรหัสกองทุน "${code}" ในระบบ NAV รายวัน`,
    };
  }

  try {
    const res = await fetch(
      `https://www.finnomena.com/fn3/api/fund/v2/public/funds/${encodeURIComponent(
        entry.fund_id
      )}/nav/q?range=1D`,
      { cache: 'no-store', signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) {
      return {
        queryCode: code,
        matchedCode: entry.short_code,
        price: null,
        currency: 'THB',
        source: 'Thai Fund NAV',
        error: `ดึง NAV กองทุน ${entry.short_code} ไม่สำเร็จ (HTTP ${res.status})`,
      };
    }

    const json = await res.json();
    const navs: Array<{ date?: string; value?: number }> = json?.data?.navs || [];
    const latest = navs[navs.length - 1];
    const navVal = Number(latest?.value);

    if (!isNaN(navVal) && navVal > 0) {
      return {
        queryCode: code,
        matchedCode: entry.short_code,
        price: Number(navVal.toFixed(4)),
        currency: 'THB',
        source: 'Thai Fund Daily NAV',
        asOf: latest?.date,
      };
    }
  } catch (err) {
    return {
      queryCode: code,
      matchedCode: entry.short_code,
      price: null,
      currency: 'THB',
      source: 'Thai Fund NAV',
      error: err instanceof Error ? err.message : 'ดึง NAV ไม่สำเร็จ',
    };
  }

  return {
    queryCode: code,
    matchedCode: entry.short_code,
    price: null,
    currency: 'THB',
    source: 'Thai Fund NAV',
    error: `ยังไม่มีข้อมูล NAV ล่าสุดสำหรับ ${entry.short_code}`,
  };
}

export async function fetchThaiFundNavs(
  codes: string[]
): Promise<Map<string, ThaiFundNavResult>> {
  const resultMap = new Map<string, ThaiFundNavResult>();
  const uniqueCodes = Array.from(new Set(codes.filter(Boolean)));
  if (uniqueCodes.length === 0) return resultMap;

  const secApiKey = process.env.SEC_API_KEY?.trim();
  const remainingForPublic: string[] = [];

  // Tier 1: Official SEC Thailand API if SEC_API_KEY is configured
  if (secApiKey) {
    await Promise.all(
      uniqueCodes.map(async (code) => {
        const secResult = await fetchNavFromSecApi(code, secApiKey);
        if (secResult && secResult.price !== null) {
          resultMap.set(code, secResult);
        } else {
          remainingForPublic.push(code);
        }
      })
    );
  } else {
    remainingForPublic.push(...uniqueCodes);
  }

  // Tier 2: Public Daily Thai Fund NAV fallback
  if (remainingForPublic.length > 0) {
    try {
      const directory = await getPublicFundDirectory();
      await Promise.all(
        remainingForPublic.map(async (code) => {
          const navResult = await fetchNavFromPublicSource(code, directory);
          resultMap.set(code, navResult);
        })
      );
    } catch (err) {
      for (const code of remainingForPublic) {
        resultMap.set(code, {
          queryCode: code,
          price: null,
          currency: 'THB',
          source: 'Thai Fund NAV',
          error: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อข้อมูล NAV กองทุนได้',
        });
      }
    }
  }

  return resultMap;
}
