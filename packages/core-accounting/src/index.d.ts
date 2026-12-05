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
