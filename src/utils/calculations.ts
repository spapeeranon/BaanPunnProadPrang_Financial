import {
  AssetCategory,
  AssetItem,
  CalculatedProjection,
  ExpenseProjectionsMap,
  FamilyMember,
} from '@/types/finance';

export function formatTHB(amount: number): string {
  return (
    '฿' +
    Number(amount || 0).toLocaleString('th-TH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatCompactTHB(amount: number): string {
  return (
    '฿' +
    Number(amount || 0).toLocaleString('th-TH', {
      maximumFractionDigits: 0,
    })
  );
}

export function formatDateTimeTH(isoString: string | null | undefined): string {
  if (!isoString) return 'ยังไม่ได้ดึงข้อมูล';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return 'ยังไม่ได้ดึงข้อมูล';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const sec = String(date.getSeconds()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}:${sec} น.`;
}

/**
 * Parses a birth date string in strict `dd.mm.yyyy` (CE / ค.ศ.) format.
 * Returns null if format or calendar date is invalid.
 */
export function parseBirthDate(dob: string | null | undefined): Date | null {
  if (!dob) return null;
  const trimmed = dob.trim();
  const match = trimmed.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return null;

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);

  if (year < 1900 || year > 2150 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Formats a Date object as `dd.mm.yyyy` (CE / ค.ศ.).
 */
export function formatDateToDdMmYyyy(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  return `${dd}.${mm}.${yyyy}`;
}

/**
 * Calculates current completed age in years from a `dd.mm.yyyy` (CE) birth date.
 */
export function calculateAgeFromBirthDate(
  dob: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  const birth = parseBirthDate(dob);
  if (!birth) return null;

  let age = referenceDate.getFullYear() - birth.getFullYear();
  const monthDiff = referenceDate.getMonth() - birth.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && referenceDate.getDate() < birth.getDate())
  ) {
    age -= 1;
  }

  return Math.max(0, age);
}

/**
 * Returns the live age of a member, preferring calculation from `birthDate`.
 */
export function getMemberAge(
  member: FamilyMember | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!member || member.id === 'ALL') return null;
  if (member.birthDate) {
    const computed = calculateAgeFromBirthDate(member.birthDate, referenceDate);
    if (computed !== null) return computed;
  }
  return member.age;
}

export function getAssetThbValue(
  asset: AssetItem,
  assetCategories: AssetCategory[],
  usdToThbRate: number
): number {
  const cat = assetCategories.find((c) => c.id === asset.categoryId);
  if (!cat) return 0;
  if (cat.type === 'market') {
    const raw = (Number(asset.units) || 0) * (Number(asset.price) || 0);
    return asset.currency === 'USD' ? raw * usdToThbRate : raw;
  }
  return Number(asset.fixedAmount) || 0;
}

export function calculateMemberProjection(
  member: FamilyMember | undefined,
  expenseProjections: ExpenseProjectionsMap
): CalculatedProjection {
  const age = getMemberAge(member);
  if (!member || member.id === 'ALL' || age === null || member.targetAge === null) {
    return {
      yearsLeft: 0,
      eduAnnual: 0,
      insAnnual: 0,
      genAnnual: 0,
      eduTotal: 0,
      insTotal: 0,
      genTotal: 0,
      annualTotal: 0,
      grandTotal: 0,
    };
  }

  const yearsLeft = Math.max(0, member.targetAge - age);
  const rates = expenseProjections[member.id];

  if (member.group === 'parent') {
    const annualGen = Number(rates?.annualGeneral) || 0;
    const grandTotal = annualGen * yearsLeft;
    return {
      yearsLeft,
      eduAnnual: 0,
      insAnnual: 0,
      genAnnual: annualGen,
      eduTotal: 0,
      insTotal: 0,
      genTotal: grandTotal,
      annualTotal: annualGen,
      grandTotal,
    };
  }

  const eduAnnual = Number(rates?.annualEducation) || 0;
  const insAnnual = Number(rates?.annualInsurance) || 0;
  const genAnnual = Number(rates?.annualGeneral) || 0;
  const annualTotal = eduAnnual + insAnnual + genAnnual;

  return {
    yearsLeft,
    eduAnnual,
    insAnnual,
    genAnnual,
    eduTotal: eduAnnual * yearsLeft,
    insTotal: insAnnual * yearsLeft,
    genTotal: genAnnual * yearsLeft,
    annualTotal,
    grandTotal: annualTotal * yearsLeft,
  };
}
