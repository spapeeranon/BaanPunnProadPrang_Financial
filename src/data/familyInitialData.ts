import {
  ActualExpenseItem,
  AssetCategory,
  AssetItem,
  DebtCategory,
  DebtItem,
  ExpenseProjectionsMap,
  FamilyFinancialSnapshot,
  FamilyMember,
  IncomeItem,
  SimpleCategory,
} from '@/types/finance';

// =========================================================================
// 0. GLOBAL DEFAULTS
// =========================================================================
export const INITIAL_USD_TO_THB_RATE = 34.5;

// =========================================================================
// 1. FAMILY MEMBERS INITIAL DATA (5 Members + Family Overview)
// สรายุทธ, มัลลิกา, ภาคิน, ภณธร, ลลิษา
// =========================================================================
export const INITIAL_FAMILY_MEMBERS: FamilyMember[] = [
  {
    id: 'ALL',
    name: 'ภาพรวมทั้งครอบครัว',
    role: 'ทั้งหมด 5 คน',
    group: 'all',
    birthDate: null,
    age: null,
    targetAge: null,
    color: 'bg-slate-800',
    icon: 'fa-users',
  },
  {
    id: 'sarayut',
    name: 'สรายุทธ',
    role: 'พ่อ',
    group: 'parent',
    birthDate: '01.01.1982',
    age: 44,
    targetAge: 60,
    color: 'bg-blue-600',
    icon: 'fa-user-tie',
  },
  {
    id: 'mallika',
    name: 'มัลลิกา',
    role: 'แม่',
    group: 'parent',
    birthDate: '01.01.1984',
    age: 42,
    targetAge: 60,
    color: 'bg-rose-500',
    icon: 'fa-user',
  },
  {
    id: 'pakin',
    name: 'ภาคิน',
    role: 'ลูกคนโต',
    group: 'child',
    birthDate: '01.01.2012',
    age: 14,
    targetAge: 22,
    color: 'bg-emerald-600',
    icon: 'fa-user-graduate',
  },
  {
    id: 'ponthon',
    name: 'ภณธร',
    role: 'ลูกคนรอง',
    group: 'child',
    birthDate: '01.01.2016',
    age: 10,
    targetAge: 22,
    color: 'bg-amber-500',
    icon: 'fa-child-reaching',
  },
  {
    id: 'lalisa',
    name: 'ลลิษา',
    role: 'ลูกคนสุดท้อง',
    group: 'child',
    birthDate: '01.01.2020',
    age: 6,
    targetAge: 22,
    color: 'bg-purple-600',
    icon: 'fa-child-dress',
  },
];

// =========================================================================
// 2. CATEGORIES ACROSS ALL 4 PILLARS
// =========================================================================
export const INITIAL_ASSET_CATEGORIES: AssetCategory[] = [
  { id: 'thai_stock', name: 'หุ้นไทย', type: 'market', defaultCurrency: 'THB', color: '#0284c7' },
  { id: 'us_stock', name: 'หุ้นอเมริกา', type: 'market', defaultCurrency: 'USD', color: '#2563eb' },
  { id: 'mutual_fund', name: 'กองทุนรวม', type: 'market', defaultCurrency: 'THB', color: '#0d9488' },
  { id: 'rmf', name: 'RMF', type: 'market', defaultCurrency: 'THB', color: '#059669' },
  { id: 'ssf', name: 'SSF', type: 'market', defaultCurrency: 'THB', color: '#10b981' },
  { id: 'btc', name: 'BTC', type: 'market', defaultCurrency: 'USD', color: '#f59e0b' },
  { id: 'other_crypto', name: 'คริปโตอื่นๆ', type: 'market', defaultCurrency: 'USD', color: '#ea580c' },
  { id: 'health_ins', name: 'ประกันสุขภาพ', type: 'fixed', defaultCurrency: 'THB', color: '#e11d48' },
  { id: 'annuity_ins', name: 'ประกันบำนาญ', type: 'fixed', defaultCurrency: 'THB', color: '#9333ea' },
  { id: 'endowment_ins', name: 'ประกันสะสมทรัพย์', type: 'fixed', defaultCurrency: 'THB', color: '#7c3aed' },
  { id: 'life_ins', name: 'ประกันชีวิต', type: 'fixed', defaultCurrency: 'THB', color: '#4f46e5' },
];

export const INITIAL_DEBT_CATEGORIES: DebtCategory[] = [
  { id: 'policy_loan', name: 'หนี้สินกรมธรรม์', color: '#9333ea', icon: 'fa-file-shield' },
  { id: 'credit_card', name: 'หนี้สินบัตรเครดิต', color: '#e11d48', icon: 'fa-credit-card' },
  { id: 'auto_loan', name: 'หนี้สินเช่าซื้อรถยนต์', color: '#ea580c', icon: 'fa-car' },
];

export const INITIAL_INCOME_CATEGORIES: SimpleCategory[] = [
  { id: 'salary_bonus', name: 'เงินเดือนและโบนัส' },
  { id: 'business_freelance', name: 'รายได้ธุรกิจ / ค่าวิชาชีพ' },
  { id: 'dividend_interest', name: 'เงินปันผล / ดอกเบี้ยรับ' },
  { id: 'rental_other', name: 'ค่าเช่า / รายได้อื่นๆ' },
];

export const INITIAL_ACTUAL_EXPENSE_CATEGORIES: SimpleCategory[] = [
  { id: 'living_family', name: 'ค่าครองชีพและค่าใช้จ่ายในบ้าน' },
  { id: 'education_act', name: 'ค่าการศึกษาและกิจกรรมลูก' },
  { id: 'insurance_prem', name: 'เบี้ยประกันภัยรวมรายปี' },
  { id: 'debt_installment', name: 'ค่างวดผ่อนชำระและดอกเบี้ย' },
  { id: 'travel_leisure', name: 'ท่องเที่ยวและไลฟ์สไตล์' },
];

// =========================================================================
// 3. INITIAL DATA FOR THE 5 MEMBERS ACROSS ALL 4 PILLARS
// =========================================================================

// 3.1 Assets
export const INITIAL_ASSETS: AssetItem[] = [
  // สรายุทธ (พ่อ)
  { id: 101, memberId: 'sarayut', categoryId: 'us_stock', symbol: 'MSTR (MicroStrategy)', ticker: 'MSTR', units: 25, price: 380.0, currency: 'USD', fixedAmount: 0 },
  { id: 102, memberId: 'sarayut', categoryId: 'us_stock', symbol: 'NVDA (NVIDIA)', ticker: 'NVDA', units: 80, price: 142.5, currency: 'USD', fixedAmount: 0 },
  { id: 103, memberId: 'sarayut', categoryId: 'btc', symbol: 'Bitcoin (BTC)', ticker: 'BTC', units: 0.45, price: 94500.0, currency: 'USD', fixedAmount: 0 },
  { id: 104, memberId: 'sarayut', categoryId: 'thai_stock', symbol: 'PTT', ticker: 'PTT.BK', units: 5000, price: 32.5, currency: 'THB', fixedAmount: 0 },
  { id: 105, memberId: 'sarayut', categoryId: 'rmf', symbol: 'SCBRMNDQ (RMF)', ticker: 'SCBRMNDQ', units: 12500, price: 18.4, currency: 'THB', fixedAmount: 0 },
  { id: 106, memberId: 'sarayut', categoryId: 'life_ins', symbol: 'ประกันชีวิตตลอดชีพ AIA #P101', units: 0, price: 0, currency: 'THB', fixedAmount: 450000 },
  { id: 107, memberId: 'sarayut', categoryId: 'annuity_ins', symbol: 'ประกันบำนาญลดหย่อนภาษี #P102', units: 0, price: 0, currency: 'THB', fixedAmount: 300000 },

  // มัลลิกา (แม่)
  { id: 201, memberId: 'mallika', categoryId: 'thai_stock', symbol: 'BDMS', ticker: 'BDMS.BK', units: 8000, price: 27.75, currency: 'THB', fixedAmount: 0 },
  { id: 202, memberId: 'mallika', categoryId: 'ssf', symbol: 'K-CHANGE-SSF', ticker: 'K-CHANGE-SSF', units: 14200, price: 14.8, currency: 'THB', fixedAmount: 0 },
  { id: 203, memberId: 'mallika', categoryId: 'rmf', symbol: 'KFGBRANRMF', ticker: 'KFGBRANRMF', units: 15000, price: 12.6, currency: 'THB', fixedAmount: 0 },
  { id: 204, memberId: 'mallika', categoryId: 'mutual_fund', symbol: 'SCBGD', ticker: 'SCBGD', units: 20000, price: 11.2, currency: 'THB', fixedAmount: 0 },
  { id: 205, memberId: 'mallika', categoryId: 'health_ins', symbol: 'ประกันสุขภาพเหมาจ่าย #M201', units: 0, price: 0, currency: 'THB', fixedAmount: 180000 },
  { id: 206, memberId: 'mallika', categoryId: 'endowment_ins', symbol: 'ประกันสะสมทรัพย์ 15/9 #M202', units: 0, price: 0, currency: 'THB', fixedAmount: 520000 },

  // ภาคิน (ลูกคนโต)
  { id: 301, memberId: 'pakin', categoryId: 'us_stock', symbol: 'VOO (S&P 500 ETF)', ticker: 'VOO', units: 12, price: 545.0, currency: 'USD', fixedAmount: 0 },
  { id: 302, memberId: 'pakin', categoryId: 'other_crypto', symbol: 'Solana (SOL)', ticker: 'SOL', units: 15, price: 215.0, currency: 'USD', fixedAmount: 0 },
  { id: 303, memberId: 'pakin', categoryId: 'health_ins', symbol: 'ประกันสุขภาพภาคิน #K301', units: 0, price: 0, currency: 'THB', fixedAmount: 85000 },
  { id: 304, memberId: 'pakin', categoryId: 'endowment_ins', symbol: 'ทุนการศึกษาสะสมทรัพย์ #K302', units: 0, price: 0, currency: 'THB', fixedAmount: 240000 },

  // ภณธร (ลูกคนรอง)
  { id: 401, memberId: 'ponthon', categoryId: 'mutual_fund', symbol: 'K-US500X-A', ticker: 'K-US500X-A', units: 9500, price: 16.5, currency: 'THB', fixedAmount: 0 },
  { id: 402, memberId: 'ponthon', categoryId: 'btc', symbol: 'Bitcoin ออมรายเดือน', ticker: 'BTC', units: 0.05, price: 94500.0, currency: 'USD', fixedAmount: 0 },
  { id: 403, memberId: 'ponthon', categoryId: 'health_ins', symbol: 'ประกันสุขภาพภณธร #T401', units: 0, price: 0, currency: 'THB', fixedAmount: 75000 },

  // ลลิษา (ลูกคนสุดท้อง)
  { id: 501, memberId: 'lalisa', categoryId: 'mutual_fund', symbol: 'SCBS&P500', ticker: 'SCBS&P500', units: 8200, price: 19.1, currency: 'THB', fixedAmount: 0 },
  { id: 502, memberId: 'lalisa', categoryId: 'health_ins', symbol: 'ประกันสุขภาพลลิษา #L501', units: 0, price: 0, currency: 'THB', fixedAmount: 90000 },
  { id: 503, memberId: 'lalisa', categoryId: 'life_ins', symbol: 'ประกันออมทรัพย์ลูกรัก #L502', units: 0, price: 0, currency: 'THB', fixedAmount: 180000 },
];

// 3.2 Liabilities (แยกกรมธรรม์, บัตรเครดิต, เช่าซื้อรถยนต์)
export const INITIAL_DEBTS: DebtItem[] = [
  { id: 1, memberId: 'sarayut', categoryId: 'policy_loan', name: 'กู้ตามกรมธรรม์ AIA #P101 (ตลอดชีพ)', balance: 120000, note: 'ดอกเบี้ย 6.0% ต่อปี' },
  { id: 2, memberId: 'mallika', categoryId: 'policy_loan', name: 'กู้ตามกรมธรรม์สะสมทรัพย์ #M202', balance: 85000, note: 'ดอกเบี้ย 5.5% ต่อปี' },
  { id: 3, memberId: 'sarayut', categoryId: 'auto_loan', name: 'สินเชื่อเช่าซื้อรถยนต์ครอบครัว (SUV)', balance: 680000, note: 'ผ่อน 18,900 บ./เดือน (เหลือ 36 งวด)' },
  { id: 4, memberId: 'sarayut', categoryId: 'credit_card', name: 'บัตรเครดิต SCB First / KBank Wisdom', balance: 42000, note: 'ยอดรอบบิลปัจจุบัน' },
  { id: 5, memberId: 'mallika', categoryId: 'credit_card', name: 'บัตรเครดิต Central The 1 / Citi', balance: 28500, note: 'ยอดใช้จ่ายในบ้านและผ่อน 0%' },
];

// 3.3 Annual Income (รายได้ต่อปี แยกรายบุคคล)
export const INITIAL_INCOMES: IncomeItem[] = [
  { id: 1, memberId: 'sarayut', categoryId: 'salary_bonus', source: 'เงินเดือนประจำและโบนัสประจำปี', annualAmount: 1850000 },
  { id: 2, memberId: 'sarayut', categoryId: 'dividend_interest', source: 'เงินปันผลหุ้นไทย-อเมริกา', annualAmount: 120000 },
  { id: 3, memberId: 'mallika', categoryId: 'salary_bonus', source: 'เงินเดือนประจำและค่าตำแหน่ง', annualAmount: 1150000 },
  { id: 4, memberId: 'mallika', categoryId: 'rental_other', source: 'รายได้ค่าเช่าคอนโดมิเนียม', annualAmount: 180000 },
  { id: 5, memberId: 'pakin', categoryId: 'dividend_interest', source: 'เงินปันผลพอร์ตออมหุ้น', annualAmount: 8500 },
];

// 3.4 Actual Expenses (ค่าใช้จ่ายจริงที่เกิดขึ้นในปัจจุบัน ต่อปี)
export const INITIAL_ACTUAL_EXPENSES: ActualExpenseItem[] = [
  { id: 1, memberId: 'sarayut', categoryId: 'living_family', name: 'ค่าใช้จ่ายส่วนกลางครอบครัวและสาธารณูปโภค', annualAmount: 480000 },
  { id: 2, memberId: 'sarayut', categoryId: 'debt_installment', name: 'ค่างวดรถยนต์และดอกเบี้ยเงินกู้', annualAmount: 240000 },
  { id: 3, memberId: 'mallika', categoryId: 'living_family', name: 'ค่าอาหาร ของใช้ในบ้าน และส่วนตัว', annualAmount: 360000 },
  { id: 4, memberId: 'mallika', categoryId: 'insurance_prem', name: 'เบี้ยประกันสุขภาพและชีวิตทั้งครอบครัว', annualAmount: 220000 },
  { id: 5, memberId: 'pakin', categoryId: 'education_act', name: 'ค่าเทอมและเรียนพิเศษ ภาคิน (ปีปัจจุบัน)', annualAmount: 165000 },
  { id: 6, memberId: 'ponthon', categoryId: 'education_act', name: 'ค่าเทอมและกิจกรรม ภณธร (ปีปัจจุบัน)', annualAmount: 135000 },
  { id: 7, memberId: 'lalisa', categoryId: 'education_act', name: 'ค่าเทอมอนุบาล/ประถม ลลิษา (ปีปัจจุบัน)', annualAmount: 120000 },
];

// 3.5 Projected Expense Rates (ค่าใช้จ่ายประมาณการต่อปี)
// พ่อแม่: annualGeneral (จนถึงอายุ 60)
// ลูก: annualEducation, annualInsurance, annualGeneral (จนถึงอายุ 22)
export const INITIAL_EXPENSE_PROJECTIONS: ExpenseProjectionsMap = {
  sarayut: { annualGeneral: 420000 },
  mallika: { annualGeneral: 360000 },
  pakin: { annualEducation: 180000, annualInsurance: 35000, annualGeneral: 96000 },
  ponthon: { annualEducation: 150000, annualInsurance: 32000, annualGeneral: 84000 },
  lalisa: { annualEducation: 140000, annualInsurance: 30000, annualGeneral: 72000 },
};

/**
 * Creates a completely fresh, isolated financial snapshot for a newly created or
 * non-legacy user: 1 family member named after their username and empty records.
 */
export function createEmptyUserSnapshot(username: string): FamilyFinancialSnapshot {
  const cleanName = username.trim() || 'ผู้ใช้';
  const safeSlug = cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'user';
  const ownerId = `owner_${safeSlug}`;

  return {
    familyMembers: [
      {
        id: 'ALL',
        name: 'ภาพรวมทั้งครอบครัว',
        role: 'ทั้งหมด 1 คน',
        group: 'all',
        birthDate: null,
        age: null,
        targetAge: null,
        color: 'bg-slate-800',
        icon: 'fa-users',
      },
      {
        id: ownerId,
        name: cleanName,
        role: 'เจ้าของบัญชี',
        group: 'parent',
        birthDate: null,
        age: 30,
        targetAge: 60,
        color: 'bg-blue-600',
        icon: 'fa-user-tie',
      },
    ],
    assetCategories: INITIAL_ASSET_CATEGORIES.map((c) => ({ ...c })),
    debtCategories: INITIAL_DEBT_CATEGORIES.map((c) => ({ ...c })),
    incomeCategories: INITIAL_INCOME_CATEGORIES.map((c) => ({ ...c })),
    actualExpenseCategories: INITIAL_ACTUAL_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
    assets: [],
    debts: [],
    incomes: [],
    actualExpenses: [],
    expenseProjections: {
      [ownerId]: { annualGeneral: 0 },
    },
    usdToThbRate: INITIAL_USD_TO_THB_RATE,
  };
}

/**
 * Returns the legacy 5-member initial snapshot (used only for seeding the
 * legacy primary account when its sheet has not been initialized yet).
 */
export function createLegacyInitialSnapshot(): FamilyFinancialSnapshot {
  return {
    familyMembers: INITIAL_FAMILY_MEMBERS.map((m) => ({ ...m })),
    assetCategories: INITIAL_ASSET_CATEGORIES.map((c) => ({ ...c })),
    debtCategories: INITIAL_DEBT_CATEGORIES.map((c) => ({ ...c })),
    incomeCategories: INITIAL_INCOME_CATEGORIES.map((c) => ({ ...c })),
    actualExpenseCategories: INITIAL_ACTUAL_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
    assets: INITIAL_ASSETS.map((a) => ({ ...a })),
    debts: INITIAL_DEBTS.map((d) => ({ ...d })),
    incomes: INITIAL_INCOMES.map((i) => ({ ...i })),
    actualExpenses: INITIAL_ACTUAL_EXPENSES.map((e) => ({ ...e })),
    expenseProjections: Object.fromEntries(
      Object.entries(INITIAL_EXPENSE_PROJECTIONS).map(([k, v]) => [k, { ...v }])
    ),
    usdToThbRate: INITIAL_USD_TO_THB_RATE,
  };
}
