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

interface SecSearchFundEntry {
  proj_id?: string;
  proj_abbr_name?: string;
  class_abbr_name?: string;
  fund_status?: string;
}

const PUBLIC_NAV_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'th-TH,th;q=0.9,en-US;q=0.8,en;q=0.7',
  Referer: 'https://www.finnomena.com/fund/',
  Origin: 'https://www.finnomena.com',
};

let publicFundCache: { fetchedAt: number; items: PublicFundDirectoryEntry[] } | null = null;
const PUBLIC_CACHE_TTL_MS = 60 * 60 * 1000;

const secProjIdCache = new Map<string, { projId: string; matchedCode: string; cachedAt: number }>();
const SEC_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export function resolveThaiFundCode(symbol: string, explicitTicker?: string): string {
  const raw = (explicitTicker?.trim() || symbol.trim()).toUpperCase();
  const stripped = raw.replace(/\s*\((RMF|SSF|THAIESG|TESG)\)\s*$/i, '').trim();
  const tokenMatch = stripped.match(/^([A-Z0-9&\-().]+)/);
  return tokenMatch ? tokenMatch[1] : stripped;
}

function normalizeFundKey(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9&]/g, '');
}

function getSecApiKeys(): { factsheetKey: string; dailyInfoKey: string } {
  const sharedKey = process.env.SEC_API_KEY?.trim() || '';
  const factsheetKey = process.env.SEC_FACTSHEET_API_KEY?.trim() || sharedKey;
  const dailyInfoKey = process.env.SEC_DAILY_INFO_API_KEY?.trim() || sharedKey;
  return { factsheetKey, dailyInfoKey };
}

function pickBestSecMatch(
  code: string,
  entries: SecSearchFundEntry[]
): { projId: string; matchedCode: string } | null {
  const upper = code.toUpperCase();
  const norm = normalizeFundKey(upper);
  const valid = entries.filter((e) => Boolean(e.proj_id));
  if (valid.length === 0) return null;

  const getLabel = (e: SecSearchFundEntry) =>
    (e.class_abbr_name || e.proj_abbr_name || '').trim().toUpperCase();

  const exact = valid.find((e) => getLabel(e) === upper);
  if (exact?.proj_id) {
    return { projId: exact.proj_id, matchedCode: getLabel(exact) || upper };
  }

  const normMatch = valid.find((e) => normalizeFundKey(getLabel(e)) === norm);
  if (normMatch?.proj_id) {
    return { projId: normMatch.proj_id, matchedCode: getLabel(normMatch) || upper };
  }

  const activeFirst =
    valid.find((e) => (e.fund_status || '').toUpperCase() === 'RG') || valid[0];
  return activeFirst?.proj_id
    ? { projId: activeFirst.proj_id, matchedCode: getLabel(activeFirst) || upper }
    : null;
}

async function resolveSecProjId(
  code: string,
  factsheetKey: string
): Promise<{ projId: string; matchedCode: string } | null> {
  const cacheKey = normalizeFundKey(code);
  const cached = secProjIdCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < SEC_CACHE_TTL_MS) {
    return { projId: cached.projId, matchedCode: cached.matchedCode };
  }

  const headers = {
    'Ocp-Apim-Subscription-Key': factsheetKey,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  for (const endpoint of [
    'https://api.sec.or.th/FundFactsheet/fund',
    'https://api.sec.or.th/FundFactsheet/fund/class_fund',
  ]) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: code }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (res.status !== 200) continue;
      const payload = await res.json();
      const list: SecSearchFundEntry[] = Array.isArray(payload) ? payload : [];
      const matched = pickBestSecMatch(code, list);
      if (matched) {
        secProjIdCache.set(cacheKey, { ...matched, cachedAt: Date.now() });
        return matched;
      }
    } catch {
      continue;
    }
  }

  return null;
}

async function fetchNavFromSecApi(
  code: string,
  factsheetKey: string,
  dailyInfoKey: string
): Promise<ThaiFundNavResult | null> {
  try {
    const resolved = await resolveSecProjId(code, factsheetKey);
    if (!resolved) return null;

    const headers = {
      'Ocp-Apim-Subscription-Key': dailyInfoKey,
      Accept: 'application/json',
    };
    const today = new Date();

    for (let daysBack = 0; daysBack < 7; daysBack++) {
      const d = new Date(today);
      d.setDate(today.getDate() - daysBack);
      const navDate = d.toISOString().slice(0, 10);

      const res = await fetch(
        `https://api.sec.or.th/FundDailyInfo/${encodeURIComponent(resolved.projId)}/dailynav/${navDate}`,
        { headers, cache: 'no-store', signal: AbortSignal.timeout(6000) }
      );

      if (res.status === 200) {
        const json = await res.json();
        const navVal = Number(json?.last_val);
        if (!isNaN(navVal) && navVal > 0) {
          return {
            queryCode: code,
            matchedCode: resolved.matchedCode,
            price: Number(navVal.toFixed(4)),
            currency: 'THB',
            source: 'SEC Thailand API (ก.ล.ต.)',
            asOf: json?.nav_date || navDate,
          };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function getPublicFundDirectory(): Promise<PublicFundDirectoryEntry[]> {
  if (publicFundCache && Date.now() - publicFundCache.fetchedAt < PUBLIC_CACHE_TTL_MS) {
    return publicFundCache.items;
  }

  let lastStatus: number | null = null;
  const endpoints: Array<{ url: string; mapItems: (json: unknown) => PublicFundDirectoryEntry[] }> = [
    {
      url: 'https://www.finnomena.com/fn3/api/fund/v2/public/funds',
      mapItems: (json: unknown) => {
        const obj = json as { data?: PublicFundDirectoryEntry[] };
        return Array.isArray(json)
          ? (json as PublicFundDirectoryEntry[])
          : Array.isArray(obj?.data)
            ? obj.data
            : [];
      },
    },
    {
      url: 'https://www.finnomena.com/fn3/api/fund/public/list',
      mapItems: (json: unknown) => {
        if (!Array.isArray(json)) return [];
        return json
          .map((raw) => {
            const item = raw as { id?: string; fund_id?: string; short_code?: string; name_th?: string };
            return {
              fund_id: item.fund_id || item.id || '',
              short_code: item.short_code || '',
              name_th: item.name_th,
            };
          })
          .filter((item) => Boolean(item.fund_id && item.short_code));
      },
    },
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url, {
        headers: PUBLIC_NAV_HEADERS,
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      lastStatus = res.status;
      if (!res.ok) continue;
      const json = await res.json();
      const items = ep.mapItems(json);
      if (items.length > 0) {
        publicFundCache = { fetchedAt: Date.now(), items };
        return items;
      }
    } catch {
      continue;
    }
  }

  if (lastStatus === 403) {
    throw new Error(
      'แหล่งข้อมูล NAV สาธารณะถูก Cloudflare บล็อก (HTTP 403) กรุณาตั้งค่า SEC_API_KEY (หรือ SEC_FACTSHEET_API_KEY + SEC_DAILY_INFO_API_KEY) ของ ก.ล.ต. ใน Vercel / .env.local'
    );
  }

  throw new Error(
    `Public Thai Fund directory responded with ${lastStatus ?? 'network error'}`
  );
}

function findMatchingPublicFund(
  code: string,
  directory: PublicFundDirectoryEntry[]
): PublicFundDirectoryEntry | undefined {
  const upper = code.toUpperCase();
  const norm = normalizeFundKey(upper);

  const exact = directory.find((f) => (f.short_code || '').toUpperCase() === upper);
  if (exact) return exact;

  const classMatch = directory.find((f) => {
    const sc = (f.short_code || '').toUpperCase();
    return sc === `${upper}(A)` || sc === `${upper}-A` || sc.startsWith(`${upper}(`);
  });
  if (classMatch) return classMatch;

  return directory.find((f) => normalizeFundKey(f.short_code || '') === norm);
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
      {
        headers: PUBLIC_NAV_HEADERS,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) {
      return {
        queryCode: code,
        matchedCode: entry.short_code,
        price: null,
        currency: 'THB',
        source: 'Thai Fund NAV',
        error:
          res.status === 403
            ? 'แหล่งข้อมูล NAV สาธารณะถูก Cloudflare บล็อก (HTTP 403) กรุณาตั้งค่า SEC_API_KEY ของ ก.ล.ต.'
            : `ดึง NAV กองทุน ${entry.short_code} ไม่สำเร็จ (HTTP ${res.status})`,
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

  const { factsheetKey, dailyInfoKey } = getSecApiKeys();
  const remainingForPublic: string[] = [];

  if (factsheetKey && dailyInfoKey) {
    await Promise.all(
      uniqueCodes.map(async (code) => {
        const secResult = await fetchNavFromSecApi(code, factsheetKey, dailyInfoKey);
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
