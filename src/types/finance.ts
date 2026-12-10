export type MemberId = 'ALL' | 'sarayut' | 'mallika' | 'pakin' | 'ponthon' | 'lalisa';
export type ConcreteMemberId = Exclude<MemberId, 'ALL'>;

export type MemberGroup = 'all' | 'parent' | 'child';

export interface FamilyMember {
  id: MemberId;
  name: string;
  role: string;
  group: MemberGroup;
  birthDate: string | null; // Format: dd.mm.yyyy (CE / ค.ศ.)
  age: number | null;
  targetAge: number | null;
  color: string;
  icon: string;
}

export type AssetCategoryType = 'market' | 'fixed';
export type CurrencyCode = 'THB' | 'USD';

export interface AssetCategory {
  id: string;
  name: string;
  type: AssetCategoryType;
  defaultCurrency: CurrencyCode;
  color: string;
}

export interface DebtCategory {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface SimpleCategory {
  id: string;
  name: string;
}

export interface AssetItem {
  id: number;
  memberId: ConcreteMemberId;
  categoryId: string;
  symbol: string;
  ticker?: string;
  units: number;
  price: number;
  currency: CurrencyCode;
  fixedAmount: number;
  priceSource?: string;
  priceUpdatedAt?: string;
}

export interface DebtItem {
  id: number;
  memberId: ConcreteMemberId;
  categoryId: string;
  name: string;
  balance: number;
  note: string;
}

export interface IncomeItem {
  id: number;
  memberId: ConcreteMemberId;
  categoryId: string;
  source: string;
  annualAmount: number;
}

export interface ActualExpenseItem {
  id: number;
  memberId: ConcreteMemberId;
  categoryId: string;
  name: string;
  annualAmount: number;
}

export interface MemberExpenseProjectionRate {
  annualEducation?: number;
  annualInsurance?: number;
  annualGeneral: number;
}

export type ExpenseProjectionsMap = Record<ConcreteMemberId, MemberExpenseProjectionRate>;

export interface CalculatedProjection {
  yearsLeft: number;
  eduAnnual: number;
  insAnnual: number;
  genAnnual: number;
  eduTotal: number;
  insTotal: number;
  genTotal: number;
  annualTotal: number;
  grandTotal: number;
}

export type ModuleTab = 'assets' | 'liabilities' | 'income' | 'expenses';

export interface ToastMessage {
  id: number;
  message: string;
  isError?: boolean;
}

export interface FamilyFinancialSnapshot {
  familyMembers: FamilyMember[];
  assetCategories: AssetCategory[];
  debtCategories: DebtCategory[];
  incomeCategories: SimpleCategory[];
  actualExpenseCategories: SimpleCategory[];
  assets: AssetItem[];
  debts: DebtItem[];
  incomes: IncomeItem[];
  actualExpenses: ActualExpenseItem[];
  expenseProjections: ExpenseProjectionsMap;
  usdToThbRate: number;
  updatedAt?: string;
}

export type GoogleSheetsMode = 'service_account' | 'apps_script' | 'unconfigured';

