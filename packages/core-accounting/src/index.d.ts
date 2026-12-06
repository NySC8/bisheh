// Type declarations for the plain-JS accounting core, so the strict TypeScript web app can import it.

// ---- currency.js
export const RIAL_PER_TOMAN: number;
export type CurrencyUnit = "RIAL" | "TOMAN";
export function rialToDisplay(rialAmount: number, unit: CurrencyUnit): number;
export function displayToRial(amount: number, unit: CurrencyUnit): number;
export function formatMoney(rialAmount: number, unit: CurrencyUnit): string;

// ---- doubleEntry.js
export interface JournalLine {
  accountId: string;
  debitRial: number;
  creditRial: number;
}
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
export function validateJournalEntry(lines: JournalLine[]): ValidationResult;
export function sumLines(lines: JournalLine[]): { debitRial: number; creditRial: number };

// ---- ledger.js
export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
}
export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  debitTotal: number;
  creditTotal: number;
  balanceRial: number;
  normalBalance: "DEBIT" | "CREDIT";
}
export interface TrialBalanceResult {
  rows: TrialBalanceRow[];
  sumDebit: number;
  sumCredit: number;
  isBalanced: boolean;
}
export function normalBalanceOf(type: AccountType): "DEBIT" | "CREDIT";
export function computeTrialBalance(
  accounts: Account[],
  allLines: { accountId: string; debitRial: number; creditRial: number }[]
): TrialBalanceResult;
export function computeFinancialStatements(trialBalanceRows: TrialBalanceRow[]): {
  balanceSheet: {
    assets: TrialBalanceRow[];
    liabilities: TrialBalanceRow[];
    equity: TrialBalanceRow[];
    totalAssetsRial: number;
    totalLiabilitiesRial: number;
    totalEquityRial: number;
  };
  incomeStatement: {
    revenue: TrialBalanceRow[];
    expense: TrialBalanceRow[];
    totalRevenueRial: number;
    totalExpenseRial: number;
    netIncomeRial: number;
  };
};

// ---- jalali.js
export const JALALI_MONTHS: string[];
export function isJalaliLeap(jy: number): boolean;
export function jalaliMonthLength(jy: number, jm: number): number;
export function isoToJalali(iso: string): { jy: number; jm: number; jd: number };
export function jalaliToIso(jy: number, jm: number, jd: number): string;
export function formatJalali(iso: string): string;
export function formatJalaliLong(iso: string): string;
export function addJalaliMonths(iso: string, n: number): string;
export function daysBetween(a: string, b: string): number;
export function addDays(iso: string, n: number): string;
export function todayIso(): string;

// ---- rent.js
export type RentStatus = "PAID" | "UPCOMING" | "LATE" | "PARTIAL_LATE" | "DUE" | "PARTIAL";
export interface RentInput {
  monthlyRial: number;
  months: number;
  startDate: string;
  payments?: { date: string; amountRial: number }[];
  penaltyRatePct?: number;
  penaltyMode?: "monthly" | "once";
  graceDays?: number;
  asOf: string;
}
export interface RentInstallment {
  index: number;
  dueDate: string;
  amountRial: number;
  paidRial: number;
  remainingRial: number;
  isDue: boolean;
  lateDays: number;
  lateMonths: number;
  penaltyRial: number;
  status: RentStatus;
}
export interface RentTotals {
  contractTotalRial: number;
  dueSoFarRial: number;
  paidRial: number;
  overpaidRial: number;
  shortfallRial: number;
  penaltyRial: number;
  payableNowRial: number;
  lateCount: number;
  paidCount: number;
  nextDueDate: string | null;
  nextDueRial: number;
  oldestUnpaidDate: string | null;
  endDate: string;
}
export function computeRent(c: RentInput): { installments: RentInstallment[]; totals: RentTotals };

// ---- smart.js
export interface RawAmount {
  value: number;
  unit: string | null;
}
export interface ParsedRentText {
  party: string | null;
  property: string | null;
  deposit: RawAmount | null;
  monthly: RawAmount | null;
  months: number | null;
  penaltyRatePct: number | null;
  paidNow: RawAmount | null;
}
export function normalizeDigits(s: string): string;
export function parseRentText(input: string): ParsedRentText;
export function amountToRial(a: RawAmount | null, defaultUnit?: "toman" | "thousand" | "million"): number | null;

// ---- fawords.js
export function isNumberWord(w: string): boolean;
export function wordsToNumber(words: string[]): number | null;
export function digitizeWordNumbers(text: string): string;

// ---- smart.js: parseDocText
export type DocKind = "expense" | "income" | "lend" | "borrow" | null;
export interface SmartDocGuess {
  kind: DocKind;
  amount: RawAmount | null;
  party: string | null;
  note: string | null;
}
export function parseDocText(input: string): SmartDocGuess;

// ---- debts.js
export type DebtStatus = "PAID" | "UPCOMING" | "LATE" | "PARTIAL_LATE" | "DUE" | "PARTIAL";
export interface DebtInstallmentInput { index: number; dueDate: string; amountRial: number }
export interface DebtInstallment extends DebtInstallmentInput {
  paidRial: number; remainingRial: number; isDue: boolean; lateDays: number; lateMonths: number; penaltyRial: number; status: DebtStatus;
}
export interface DebtTotals {
  principalRial: number; dueSoFarRial: number; paidRial: number; overpaidRial: number; shortfallRial: number;
  penaltyRial: number; payableNowRial: number; lateCount: number; paidCount: number;
  nextDueDate: string | null; nextDueRial: number; oldestUnpaidDate: string | null; endDate: string;
}
export function buildEqualInstallments(c: { startDate: string; count: number; frequencyUnit: "day" | "month"; frequencyEvery?: number; totalRial: number }): DebtInstallmentInput[];
export function computeDebtSchedule(c: {
  installments: DebtInstallmentInput[];
  payments?: { date: string; amountRial: number }[];
  penaltyRatePct?: number;
  penaltyMode?: "monthly" | "once";
  graceDays?: number;
  asOf: string;
}): { installments: DebtInstallment[]; totals: DebtTotals };
