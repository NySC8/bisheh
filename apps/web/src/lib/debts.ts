import { buildEqualInstallments, computeDebtSchedule, type DebtInstallment, type DebtTotals } from "@bisheh/core-accounting";
import { supabase } from "./supabaseClient";

export type DebtKind = "RECEIVABLE" | "PAYABLE";
export interface ScheduleRow {
  due_date: string;
  amount_rial: number;
}
export interface DebtContract {
  id: string;
  kind: DebtKind;
  party_name: string;
  subject: string | null;
  principal_rial: number;
  start_date: string;
  count: number;
  frequency_unit: "day" | "month";
  frequency_every: number;
  custom_schedule: ScheduleRow[] | null;
  penalty_rate: number;
  penalty_mode: "monthly" | "once";
  grace_days: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}
export interface DebtPayment {
  id: string;
  debt_id: string;
  paid_at: string;
  amount_rial: number;
  note: string | null;
}
export interface DebtView {
  contract: DebtContract;
  payments: DebtPayment[];
  installments: DebtInstallment[];
  totals: DebtTotals;
}

export function buildDebtView(contract: DebtContract, payments: DebtPayment[], asOf: string): DebtView {
  const installments =
    contract.custom_schedule && contract.custom_schedule.length > 0
      ? contract.custom_schedule.map((r, i) => ({ index: i + 1, dueDate: r.due_date, amountRial: Number(r.amount_rial) }))
      : buildEqualInstallments({
          startDate: contract.start_date,
          count: contract.count,
          frequencyUnit: contract.frequency_unit,
          frequencyEvery: contract.frequency_every,
          totalRial: Number(contract.principal_rial),
        });
  const r = computeDebtSchedule({
    installments,
    payments: payments.map((p) => ({ date: p.paid_at, amountRial: Number(p.amount_rial) })),
    penaltyRatePct: Number(contract.penalty_rate),
    penaltyMode: contract.penalty_mode,
    graceDays: contract.grace_days,
    asOf,
  });
  return { contract, payments, installments: r.installments, totals: r.totals };
}

export async function loadAllDebts(asOf: string): Promise<{ views: DebtView[]; error: string | null }> {
  const [c, p] = await Promise.all([
    supabase.from("debt_contracts").select("*").order("created_at", { ascending: false }),
    supabase.from("debt_payments").select("*").order("paid_at", { ascending: true }),
  ]);
  if (c.error) return { views: [], error: c.error.message };
  if (p.error) return { views: [], error: p.error.message };
  const contracts = (c.data ?? []) as DebtContract[];
  const payments = (p.data ?? []) as DebtPayment[];
  return {
    views: contracts.map((ct) => buildDebtView(ct, payments.filter((x) => x.debt_id === ct.id), asOf)),
    error: null,
  };
}

export function debtErrorHint(msg: string): string {
  if (/relation .*debt_|does not exist|schema cache/i.test(msg)) {
    return "جدول‌های بدهی و طلب هنوز در دیتابیس ساخته نشده‌اند. فایل supabase/UPDATE_EXISTING.sql را در SQL Editor سوپابیس اجرا کنید.";
  }
  return msg;
}

export const KIND_LABEL: Record<DebtKind, string> = { RECEIVABLE: "طلب من از دیگری", PAYABLE: "بدهی من به دیگری" };
