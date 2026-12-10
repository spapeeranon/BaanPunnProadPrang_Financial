import { GoogleAuth } from 'google-auth-library';
import {
  ActualExpenseItem,
  AssetCategory,
  AssetCategoryType,
  AssetItem,
  ConcreteMemberId,
  CurrencyCode,
  DebtCategory,
  DebtItem,
  ExpenseProjectionsMap,
  FamilyFinancialSnapshot,
  FamilyMember,
  GoogleSheetsMode,
  IncomeItem,
  MemberGroup,
  MemberId,
  SimpleCategory,
} from '@/types/finance';
import {
  INITIAL_EXPENSE_PROJECTIONS,
  INITIAL_FAMILY_MEMBERS,
  INITIAL_USD_TO_THB_RATE,
} from '@/data/familyInitialData';
import {
  calculateAgeFromBirthDate,
  formatDateToDdMmYyyy,
  parseBirthDate,
} from '@/utils/calculations';

export const SHEET_NAMES = [
  'Members',
  'Assets',
  'Liabilities',
  'Income',
  'ActualExpenses',
  'Projections',
  'Categories',
  'Settings',
] as const;

export type SheetName = (typeof SHEET_NAMES)[number];

type CellValue = string | number;
export type SheetRowsMap = Record<SheetName, CellValue[][]>;

const STANDARD_SETTINGS_KEYS = new Set(['usdToThbRate', 'updatedAt']);
const cachedExtraSettings = new Map<string, string>();

export function getGoogleSheetsMode(): GoogleSheetsMode {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.trim();

  if (spreadsheetId && serviceEmail && privateKey) {
    return 'service_account';
  }

  const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim();
  if (appsScriptUrl) {
    return 'apps_script';
  }

  return 'unconfigured';
}

// =========================================================================
// SERIALIZE / DESERIALIZE SNAPSHOT <-> 8 READABLE GOOGLE SHEET TABLES
// =========================================================================

export function serializeSnapshotToSheets(
  snapshot: FamilyFinancialSnapshot,
  extraSettings?: Array<[string, CellValue]>
): SheetRowsMap {
  const nowIso = snapshot.updatedAt || new Date().toISOString();

  const membersRows: CellValue[][] = [
    ['id', 'name', 'role', 'group', 'birthDate', 'age', 'targetAge', 'color', 'icon'],
    ...snapshot.familyMembers.map((m) => {
      const computedAge = m.birthDate ? calculateAgeFromBirthDate(m.birthDate) : m.age;
      return [
        m.id,
        m.name,
        m.role,
        m.group,
        m.birthDate ?? '',
        computedAge === null ? '' : computedAge,
        m.targetAge === null ? '' : m.targetAge,
        m.color,
        m.icon,
      ];
    }),
  ];

  const assetsRows: CellValue[][] = [
    [
      'id',
      'memberId',
      'categoryId',
      'symbol',
      'ticker',
      'units',
      'price',
      'currency',
      'fixedAmount',
      'priceSource',
      'priceUpdatedAt',
    ],
    ...snapshot.assets.map((a) => [
      a.id,
      a.memberId,
      a.categoryId,
      a.symbol,
      a.ticker ?? '',
      a.units,
      a.price,
      a.currency,
      a.fixedAmount,
      a.priceSource ?? '',
      a.priceUpdatedAt ?? '',
    ]),
  ];

  const liabilitiesRows: CellValue[][] = [
    ['id', 'memberId', 'categoryId', 'name', 'balance', 'note'],
    ...snapshot.debts.map((d) => [d.id, d.memberId, d.categoryId, d.name, d.balance, d.note]),
  ];

  const incomeRows: CellValue[][] = [
    ['id', 'memberId', 'categoryId', 'source', 'annualAmount'],
    ...snapshot.incomes.map((i) => [i.id, i.memberId, i.categoryId, i.source, i.annualAmount]),
  ];

  const actualExpensesRows: CellValue[][] = [
    ['id', 'memberId', 'categoryId', 'name', 'annualAmount'],
    ...snapshot.actualExpenses.map((e) => [e.id, e.memberId, e.categoryId, e.name, e.annualAmount]),
  ];

  const projectionEntries = Object.entries(snapshot.expenseProjections) as Array<
    [ConcreteMemberId, FamilyFinancialSnapshot['expenseProjections'][ConcreteMemberId]]
  >;

  const projectionsRows: CellValue[][] = [
    ['memberId', 'annualEducation', 'annualInsurance', 'annualGeneral'],
    ...projectionEntries.map(([memberId, rates]) => [
      memberId,
      rates.annualEducation ?? 0,
      rates.annualInsurance ?? 0,
      rates.annualGeneral ?? 0,
    ]),
  ];

  const categoriesRows: CellValue[][] = [
    ['domain', 'id', 'name', 'type', 'defaultCurrency', 'color', 'icon'],
    ...snapshot.assetCategories.map((c) => [
      'assets',
      c.id,
      c.name,
      c.type,
      c.defaultCurrency,
      c.color,
      '',
    ]),
    ...snapshot.debtCategories.map((c) => ['liabilities', c.id, c.name, '', '', c.color, c.icon]),
    ...snapshot.incomeCategories.map((c) => ['income', c.id, c.name, '', '', '', '']),
    ...snapshot.actualExpenseCategories.map((c) => ['expenses', c.id, c.name, '', '', '', '']),
  ];

  const settingsRows: CellValue[][] = [
    ['key', 'value'],
    ['usdToThbRate', snapshot.usdToThbRate],
    ['updatedAt', nowIso],
    ...(extraSettings || []).filter(([k]) => !STANDARD_SETTINGS_KEYS.has(k)),
  ];

  return {
    Members: membersRows,
    Assets: assetsRows,
    Liabilities: liabilitiesRows,
    Income: incomeRows,
    ActualExpenses: actualExpensesRows,
    Projections: projectionsRows,
    Categories: categoriesRows,
    Settings: settingsRows,
  };
}

function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return isNaN(val) ? fallback : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
}

function toStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

function normalizeBirthDateCell(rawVal: unknown): string | null {
  const str = toStr(rawVal).trim();
  if (!str) return null;
  if (parseBirthDate(str)) return str;
  // Handle ISO date string or JS Date serialization if Google Sheets auto-parsed a date cell
  const parsedDate = new Date(str);
  if (!isNaN(parsedDate.getTime())) {
    return formatDateToDdMmYyyy(parsedDate);
  }
  return null;
}

export function deserializeSheetsToSnapshot(
  sheets: Partial<Record<SheetName, unknown[][]>>
): FamilyFinancialSnapshot | null {
  const rawMembersSheet = sheets.Members || [];
  const membersHeader = (rawMembersSheet[0] || []).map((h) => toStr(h).trim().toLowerCase());
  const hasBirthDateColumn = membersHeader.includes('birthdate');

  const memberRows = rawMembersSheet.slice(1).filter((r) => r && toStr(r[0]).trim() !== '');
  const categoryRows = (sheets.Categories || []).slice(1).filter((r) => r && toStr(r[0]).trim() !== '');

  // If Members and Categories are both empty, the spreadsheet has not been initialized yet
  if (memberRows.length === 0 && categoryRows.length === 0) {
    return null;
  }

  const familyMembers: FamilyMember[] =
    memberRows.length > 0
      ? memberRows.map((r) => {
          const id = toStr(r[0]) as MemberId;
          const fallbackMember = INITIAL_FAMILY_MEMBERS.find((m) => m.id === id);

          if (hasBirthDateColumn) {
            const birthDate =
              id === 'ALL'
                ? null
                : normalizeBirthDateCell(r[4]) ?? fallbackMember?.birthDate ?? null;
            const ageRaw = toStr(r[5]).trim();
            const targetRaw = toStr(r[6]).trim();
            const computedAge = birthDate
              ? calculateAgeFromBirthDate(birthDate)
              : ageRaw === ''
                ? null
                : toNum(ageRaw);
            return {
              id,
              name: toStr(r[1]),
              role: toStr(r[2]),
              group: (toStr(r[3]) || 'child') as MemberGroup,
              birthDate,
              age: computedAge,
              targetAge: targetRaw === '' ? null : toNum(targetRaw),
              color: toStr(r[7]) || 'bg-slate-600',
              icon: toStr(r[8]) || 'fa-user',
            };
          }

          // Legacy 8-column format (before birthDate column was added)
          const ageRaw = toStr(r[4]).trim();
          const targetRaw = toStr(r[5]).trim();
          const legacyAge = ageRaw === '' ? null : toNum(ageRaw);
          const birthDate = id === 'ALL' ? null : fallbackMember?.birthDate ?? null;
          return {
            id,
            name: toStr(r[1]),
            role: toStr(r[2]),
            group: (toStr(r[3]) || 'child') as MemberGroup,
            birthDate,
            age: birthDate ? calculateAgeFromBirthDate(birthDate) : legacyAge,
            targetAge: targetRaw === '' ? null : toNum(targetRaw),
            color: toStr(r[6]) || 'bg-slate-600',
            icon: toStr(r[7]) || 'fa-user',
          };
        })
      : INITIAL_FAMILY_MEMBERS;

  const concreteMemberCount = familyMembers.filter((m) => m.id !== 'ALL').length;
  const normalizedFamilyMembers = familyMembers.map((m) =>
    m.id === 'ALL' ? { ...m, role: `ทั้งหมด ${concreteMemberCount} คน` } : m
  );

  const assetCategories: AssetCategory[] = [];
  const debtCategories: DebtCategory[] = [];
  const incomeCategories: SimpleCategory[] = [];
  const actualExpenseCategories: SimpleCategory[] = [];

  for (const r of categoryRows) {
    const domain = toStr(r[0]);
    const id = toStr(r[1]);
    const name = toStr(r[2]);
    if (!id || !name) continue;

    if (domain === 'assets') {
      assetCategories.push({
        id,
        name,
        type: (toStr(r[3]) === 'fixed' ? 'fixed' : 'market') as AssetCategoryType,
        defaultCurrency: (toStr(r[4]) === 'USD' ? 'USD' : 'THB') as CurrencyCode,
        color: toStr(r[5]) || '#2563eb',
      });
    } else if (domain === 'liabilities') {
      debtCategories.push({
        id,
        name,
        color: toStr(r[5]) || '#e11d48',
        icon: toStr(r[6]) || 'fa-file-invoice-dollar',
      });
    } else if (domain === 'income') {
      incomeCategories.push({ id, name });
    } else if (domain === 'expenses') {
      actualExpenseCategories.push({ id, name });
    }
  }

  const assets: AssetItem[] = (sheets.Assets || [])
    .slice(1)
    .filter((r) => r && toStr(r[0]).trim() !== '')
    .map((r) => ({
      id: toNum(r[0], Date.now()),
      memberId: toStr(r[1]) as ConcreteMemberId,
      categoryId: toStr(r[2]),
      symbol: toStr(r[3]),
      ticker: toStr(r[4]).trim() || undefined,
      units: toNum(r[5]),
      price: toNum(r[6]),
      currency: (toStr(r[7]) === 'USD' ? 'USD' : 'THB') as CurrencyCode,
      fixedAmount: toNum(r[8]),
      priceSource: toStr(r[9]).trim() || undefined,
      priceUpdatedAt: toStr(r[10]).trim() || undefined,
    }));

  const debts: DebtItem[] = (sheets.Liabilities || [])
    .slice(1)
    .filter((r) => r && toStr(r[0]).trim() !== '')
    .map((r) => ({
      id: toNum(r[0], Date.now()),
      memberId: toStr(r[1]) as ConcreteMemberId,
      categoryId: toStr(r[2]),
      name: toStr(r[3]),
      balance: toNum(r[4]),
      note: toStr(r[5]),
    }));

  const incomes: IncomeItem[] = (sheets.Income || [])
    .slice(1)
    .filter((r) => r && toStr(r[0]).trim() !== '')
    .map((r) => ({
      id: toNum(r[0], Date.now()),
      memberId: toStr(r[1]) as ConcreteMemberId,
      categoryId: toStr(r[2]),
      source: toStr(r[3]),
      annualAmount: toNum(r[4]),
    }));

  const actualExpenses: ActualExpenseItem[] = (sheets.ActualExpenses || [])
    .slice(1)
    .filter((r) => r && toStr(r[0]).trim() !== '')
    .map((r) => ({
      id: toNum(r[0], Date.now()),
      memberId: toStr(r[1]) as ConcreteMemberId,
      categoryId: toStr(r[2]),
      name: toStr(r[3]),
      annualAmount: toNum(r[4]),
    }));

  const expenseProjections: ExpenseProjectionsMap = {};
  for (const m of normalizedFamilyMembers) {
    if (m.id === 'ALL') continue;
    const initProj = INITIAL_EXPENSE_PROJECTIONS[m.id];
    if (initProj) {
      expenseProjections[m.id] = { ...initProj };
    } else {
      expenseProjections[m.id] =
        m.group === 'parent'
          ? { annualGeneral: 0 }
          : { annualEducation: 0, annualInsurance: 0, annualGeneral: 0 };
    }
  }

  const projRows = (sheets.Projections || []).slice(1).filter((r) => r && toStr(r[0]).trim() !== '');
  for (const r of projRows) {
    const memberId = toStr(r[0]).trim() as ConcreteMemberId;
    if (!memberId || memberId === 'ALL') continue;
    const member = normalizedFamilyMembers.find((m) => m.id === memberId);
    const edu = toNum(r[1]);
    const ins = toNum(r[2]);
    const gen = toNum(r[3]);
    expenseProjections[memberId] =
      member?.group === 'parent'
        ? { annualGeneral: gen }
        : { annualEducation: edu, annualInsurance: ins, annualGeneral: gen };
  }

  let usdToThbRate = INITIAL_USD_TO_THB_RATE;
  let updatedAt: string | undefined;
  for (const r of (sheets.Settings || []).slice(1)) {
    const key = toStr(r?.[0]).trim();
    const val = toStr(r?.[1]).trim();
    if (key === 'usdToThbRate' && val) {
      const parsed = Number(val);
      if (!isNaN(parsed) && parsed > 0) usdToThbRate = parsed;
    } else if (key === 'updatedAt' && val) {
      updatedAt = val;
    } else if (key && !STANDARD_SETTINGS_KEYS.has(key)) {
      cachedExtraSettings.set(key, toStr(r?.[1]));
    }
  }

  return {
    familyMembers: normalizedFamilyMembers,
    assetCategories,
    debtCategories,
    incomeCategories,
    actualExpenseCategories,
    assets,
    debts,
    incomes,
    actualExpenses,
    expenseProjections,
    usdToThbRate,
    updatedAt,
  };
}

// =========================================================================
// MODE 1: GOOGLE SHEETS API v4 VIA SERVICE ACCOUNT (google-auth-library)
// =========================================================================

async function getServiceAccountToken(): Promise<string> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_PRIVATE_KEY?.trim();

  if (!email || !rawKey) {
    throw new Error('Missing GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY');
  }

  const privateKey = rawKey.replace(/\\n/g, '\n');

  const auth = new GoogleAuth({
    credentials: {
      client_email: email,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const client = await auth.getClient();
  const tokenRes = await client.getAccessToken();
  if (!tokenRes.token) {
    throw new Error('Failed to obtain Google OAuth access token');
  }
  return tokenRes.token;
}

async function ensureRequiredTabsExist(spreadsheetId: string, token: string): Promise<void> {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }
  );

  if (!metaRes.ok) {
    const txt = await metaRes.text();
    throw new Error(`Google Sheets metadata error (${metaRes.status}): ${txt.slice(0, 200)}`);
  }

  const meta = await metaRes.json();
  const existingTitles = new Set<string>(
    (meta?.sheets || [])
      .map((s: { properties?: { title?: string } }) => s?.properties?.title)
      .filter(Boolean)
  );

  const missingTabs = SHEET_NAMES.filter((name) => !existingTitles.has(name));
  if (missingTabs.length === 0) return;

  const createRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
      cache: 'no-store',
    }
  );

  if (!createRes.ok) {
    const txt = await createRes.text();
    throw new Error(`Failed creating missing tabs (${createRes.status}): ${txt.slice(0, 200)}`);
  }
}

async function loadFromServiceAccount(): Promise<FamilyFinancialSnapshot | null> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!.trim();
  const token = await getServiceAccountToken();
  await ensureRequiredTabsExist(spreadsheetId, token);

  const rangesQuery = SHEET_NAMES.map((name) => `ranges=${encodeURIComponent(`${name}!A:Z`)}`).join(
    '&'
  );

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchGet?${rangesQuery}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Google Sheets read error (${res.status}): ${txt.slice(0, 200)}`);
  }

  const json = await res.json();
  const valueRanges: Array<{ range?: string; values?: unknown[][] }> = json?.valueRanges || [];
  const sheetsMap: Partial<Record<SheetName, unknown[][]>> = {};

  SHEET_NAMES.forEach((name, idx) => {
    sheetsMap[name] = valueRanges[idx]?.values || [];
  });

  return deserializeSheetsToSnapshot(sheetsMap);
}

async function saveToServiceAccount(
  snapshot: FamilyFinancialSnapshot,
  extraSettings: Array<[string, CellValue]>
): Promise<void> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!.trim();
  const token = await getServiceAccountToken();
  await ensureRequiredTabsExist(spreadsheetId, token);

  const sheetsMap = serializeSnapshotToSheets(snapshot, extraSettings);

  // 1. Clear old rows in all 8 tabs
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchClear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ranges: SHEET_NAMES.map((name) => `${name}!A:Z`),
      }),
      cache: 'no-store',
    }
  );

  if (!clearRes.ok) {
    const txt = await clearRes.text();
    throw new Error(`Google Sheets clear error (${clearRes.status}): ${txt.slice(0, 200)}`);
  }

  // 2. Write fresh rows to all 8 tabs in one batchUpdate call
  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: SHEET_NAMES.map((name) => ({
          range: `${name}!A1`,
          values: sheetsMap[name],
        })),
      }),
      cache: 'no-store',
    }
  );

  if (!writeRes.ok) {
    const txt = await writeRes.text();
    throw new Error(`Google Sheets write error (${writeRes.status}): ${txt.slice(0, 200)}`);
  }
}

// =========================================================================
// MODE 2: GOOGLE APPS SCRIPT WEB APP (Zero-GCP 2-Minute Setup)
// =========================================================================

async function loadFromAppsScript(): Promise<FamilyFinancialSnapshot | null> {
  const baseUrl = process.env.GOOGLE_APPS_SCRIPT_URL!.trim();
  const secret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim();
  const url = secret
    ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}secret=${encodeURIComponent(secret)}`
    : baseUrl;

  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Google Apps Script GET error (HTTP ${res.status})`);
  }

  const json = await res.json();
  if (json?.error) {
    throw new Error(json.error);
  }
  if (!json?.sheets) return null;

  return deserializeSheetsToSnapshot(json.sheets);
}

async function saveToAppsScript(
  snapshot: FamilyFinancialSnapshot,
  extraSettings: Array<[string, CellValue]>
): Promise<void> {
  const baseUrl = process.env.GOOGLE_APPS_SCRIPT_URL!.trim();
  const secret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim();
  const sheetsMap = serializeSnapshotToSheets(snapshot, extraSettings);

  const res = await fetch(baseUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: secret || undefined,
      sheets: sheetsMap,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Google Apps Script POST error (HTTP ${res.status})`);
  }

  const json = await res.json();
  if (json?.error) {
    throw new Error(json.error);
  }
}

// =========================================================================
// SETTINGS KEY HELPERS (Preserves auth_users across financial saves)
// =========================================================================

async function readSettingsRowsRaw(): Promise<unknown[][]> {
  const mode = getGoogleSheetsMode();
  if (mode === 'unconfigured') return [];

  if (mode === 'service_account') {
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!.trim();
    const token = await getServiceAccountToken();
    await ensureRequiredTabsExist(spreadsheetId, token);

    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent('Settings!A:B')}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Google Sheets settings read error (${res.status}): ${txt.slice(0, 200)}`);
    }

    const json = (await res.json()) as { values?: unknown[][] };
    return json?.values || [];
  }

  const baseUrl = process.env.GOOGLE_APPS_SCRIPT_URL!.trim();
  const secret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim();
  const url = secret
    ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}secret=${encodeURIComponent(secret)}`
    : baseUrl;

  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Google Apps Script GET error (HTTP ${res.status})`);
  }

  const json = (await res.json()) as { error?: string; sheets?: { Settings?: unknown[][] } };
  if (json?.error) {
    throw new Error(json.error);
  }
  return json?.sheets?.Settings || [];
}

async function readAllExtraSettings(): Promise<Array<[string, CellValue]>> {
  try {
    const rows = await readSettingsRowsRaw();
    const map = new Map<string, string>(cachedExtraSettings);
    for (const r of rows.slice(1)) {
      const key = toStr(r?.[0]).trim();
      if (key && !STANDARD_SETTINGS_KEYS.has(key)) {
        const val = toStr(r?.[1]);
        map.set(key, val);
        cachedExtraSettings.set(key, val);
      }
    }
    return Array.from(map.entries());
  } catch {
    return Array.from(cachedExtraSettings.entries());
  }
}

export async function readGoogleSheetsSetting(key: string): Promise<string | null> {
  if (getGoogleSheetsMode() === 'unconfigured') return null;

  const rows = await readSettingsRowsRaw();
  let found: string | null = null;
  for (const r of rows.slice(1)) {
    const k = toStr(r?.[0]).trim();
    const v = toStr(r?.[1]);
    if (k && !STANDARD_SETTINGS_KEYS.has(k)) {
      cachedExtraSettings.set(k, v);
    }
    if (k === key) {
      found = v;
    }
  }
  return found;
}

async function writeSettingsSheetRows(nextRows: CellValue[][]): Promise<void> {
  const mode = getGoogleSheetsMode();
  if (mode === 'unconfigured') {
    throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Sheets');
  }

  if (mode === 'service_account') {
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!.trim();
    const token = await getServiceAccountToken();
    await ensureRequiredTabsExist(spreadsheetId, token);

    const clearRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchClear`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ranges: ['Settings!A:Z'] }),
        cache: 'no-store',
      }
    );
    if (!clearRes.ok) {
      const txt = await clearRes.text();
      throw new Error(`Google Sheets settings clear error (${clearRes.status}): ${txt.slice(0, 200)}`);
    }

    const writeRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: [{ range: 'Settings!A1', values: nextRows }],
        }),
        cache: 'no-store',
      }
    );
    if (!writeRes.ok) {
      const txt = await writeRes.text();
      throw new Error(`Google Sheets settings write error (${writeRes.status}): ${txt.slice(0, 200)}`);
    }
    return;
  }

  const baseUrl = process.env.GOOGLE_APPS_SCRIPT_URL!.trim();
  const secret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim();
  const res = await fetch(baseUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: secret || undefined,
      sheets: { Settings: nextRows },
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Google Apps Script POST error (HTTP ${res.status})`);
  }

  const json = (await res.json()) as { error?: string };
  if (json?.error) {
    throw new Error(json.error);
  }
}

export async function writeGoogleSheetsSetting(key: string, value: string): Promise<void> {
  if (getGoogleSheetsMode() === 'unconfigured') {
    throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Sheets');
  }

  const existingRows = await readSettingsRowsRaw().catch(() => [] as unknown[][]);
  const entries = new Map<string, CellValue>();
  for (const r of existingRows.slice(1)) {
    const k = toStr(r?.[0]).trim();
    if (!k) continue;
    const rawVal = r?.[1];
    entries.set(k, typeof rawVal === 'number' ? rawVal : toStr(rawVal));
    if (!STANDARD_SETTINGS_KEYS.has(k)) {
      cachedExtraSettings.set(k, toStr(rawVal));
    }
  }

  entries.set(key, value);
  if (!STANDARD_SETTINGS_KEYS.has(key)) {
    cachedExtraSettings.set(key, value);
  }

  const nextRows: CellValue[][] = [['key', 'value'], ...Array.from(entries.entries())];
  await writeSettingsSheetRows(nextRows);
}

export async function readGoogleSheetsSettingsByPrefix(
  prefix: string
): Promise<Array<[string, string]>> {
  if (getGoogleSheetsMode() === 'unconfigured') return [];

  const rows = await readSettingsRowsRaw();
  const matches: Array<[string, string]> = [];
  for (const r of rows.slice(1)) {
    const k = toStr(r?.[0]).trim();
    const v = toStr(r?.[1]);
    if (k && !STANDARD_SETTINGS_KEYS.has(k)) {
      cachedExtraSettings.set(k, v);
    }
    if (k.startsWith(prefix)) {
      matches.push([k, v]);
    }
  }
  return matches;
}

export async function replaceGoogleSheetsSettingsByPrefix(
  prefix: string,
  nextEntries: Array<[string, string]>
): Promise<void> {
  if (getGoogleSheetsMode() === 'unconfigured') {
    throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Sheets');
  }

  const existingRows = await readSettingsRowsRaw().catch(() => [] as unknown[][]);
  const entries = new Map<string, CellValue>();

  for (const r of existingRows.slice(1)) {
    const k = toStr(r?.[0]).trim();
    if (!k || k.startsWith(prefix)) continue;
    const rawVal = r?.[1];
    entries.set(k, typeof rawVal === 'number' ? rawVal : toStr(rawVal));
    if (!STANDARD_SETTINGS_KEYS.has(k)) {
      cachedExtraSettings.set(k, toStr(rawVal));
    }
  }

  for (const k of Array.from(cachedExtraSettings.keys())) {
    if (k.startsWith(prefix)) {
      cachedExtraSettings.delete(k);
    }
  }

  for (const [k, v] of nextEntries) {
    entries.set(k, v);
    if (!STANDARD_SETTINGS_KEYS.has(k)) {
      cachedExtraSettings.set(k, v);
    }
  }

  const nextRows: CellValue[][] = [['key', 'value'], ...Array.from(entries.entries())];
  await writeSettingsSheetRows(nextRows);
}

// =========================================================================
// PUBLIC FACADE
// =========================================================================

export async function loadFamilyDataFromGoogleSheets(): Promise<{
  mode: GoogleSheetsMode;
  snapshot: FamilyFinancialSnapshot | null;
}> {
  const mode = getGoogleSheetsMode();
  if (mode === 'unconfigured') {
    return { mode, snapshot: null };
  }

  const snapshot =
    mode === 'service_account' ? await loadFromServiceAccount() : await loadFromAppsScript();
  return { mode, snapshot };
}

export async function saveFamilyDataToGoogleSheets(
  snapshot: FamilyFinancialSnapshot
): Promise<{ mode: GoogleSheetsMode; updatedAt: string }> {
  const mode = getGoogleSheetsMode();
  const updatedAt = new Date().toISOString();

  if (mode === 'unconfigured') {
    throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Sheets ในไฟล์ .env.local');
  }

  const extraSettings = await readAllExtraSettings();
  const stamped: FamilyFinancialSnapshot = { ...snapshot, updatedAt };
  if (mode === 'service_account') {
    await saveToServiceAccount(stamped, extraSettings);
  } else {
    await saveToAppsScript(stamped, extraSettings);
  }

  return { mode, updatedAt };
}
