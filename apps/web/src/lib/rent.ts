import { computeRent, type RentInstallment, type RentTotals } from "@bisheh/core-accounting";
import { supabase } from "./supabaseClient";

export interface RentContract {
  id: string;
  party_name: string;
  property_title: string | null;
  deposit_rial: number;
  monthly_rial: number;
  start_date: string;
  months: number;
  penalty_rate: number;
  penalty_mode: "monthly" | "once";
  grace_days: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}
export interface RentPayment {
  id: string;
  contract_id: string;
  paid_at: string;
  amount_rial: number;
  note: string | null;
}
export interface RentView {
  contract: RentContract;
  payments: RentPayment[];
  installments: RentInstallment[];
  totals: RentTotals;
}

export function buildView(contract: RentContract, payments: RentPayment[], asOf: string): RentView {
  const r = computeRent({
    monthlyRial: Number(contract.monthly_rial),
    months: contract.months,
    startDate: contract.start_date,
    payments: payments.map((p) => ({ date: p.paid_at, amountRial: Number(p.amount_rial) })),
    penaltyRatePct: Number(contract.penalty_rate),
    penaltyMode: contract.penalty_mode,
    graceDays: contract.grace_days,
    asOf,
  });
  return { contract, payments, installments: r.installments, totals: r.totals };
}

export async function loadAllRent(asOf: string): Promise<{ views: RentView[]; error: string | null }> {
  const [c, p] = await Promise.all([
    supabase.from("rent_contracts").select("*").order("created_at", { ascending: false }),
    supabase.from("rent_payments").select("*").order("paid_at", { ascending: true }),
  ]);
  if (c.error) return { views: [], error: c.error.message };
  if (p.error) return { views: [], error: p.error.message };
  const contracts = (c.data ?? []) as RentContract[];
  const payments = (p.data ?? []) as RentPayment[];
  return {
    views: contracts.map((ct) =>
      buildView(
        ct,
        payments.filter((x) => x.contract_id === ct.id),
        asOf
      )
    ),
    error: null,
  };
}

export function rentErrorHint(msg: string): string {
  if (/relation .*rent_|does not exist|schema cache/i.test(msg)) {
    return "جدول‌های رهن و اجاره هنوز در دیتابیس ساخته نشده‌اند. فایل supabase/migrations/0009_rent_contracts.sql را در SQL Editor سوپابیس اجرا کنید.";
  }
  return msg;
}

export const AMOUNT_UNITS = [
  { key: "million", label: "میلیون تومان", rial: 10_000_000 },
  { key: "thousand", label: "هزار تومان", rial: 10_000 },
  { key: "toman", label: "تومان", rial: 10 },
] as const;
export type AmountUnitKey = (typeof AMOUNT_UNITS)[number]["key"];
