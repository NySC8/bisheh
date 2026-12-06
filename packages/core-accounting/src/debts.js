// بدهی و طلب عمومی (نه فقط رهن): وام، فروش اقساطی، قرض دادن/گرفتن و هر بدهی دیگر.
// برخلاف رهن (که همیشه ماهانه و با اجارهٔ ثابت است)، اینجا:
//  - مدت می‌تواند روزانه یا ماهانه باشد (مثلاً هر ۱۵ روز، یا هر ۲ ماه)
//  - مبلغ هر قسط می‌تواند مساوی باشد یا کاملاً دلخواه (برنامهٔ سفارشی)
import { addDays, addJalaliMonths, daysBetween } from "./jalali.js";
import { countLatePeriods } from "./penalty.js";

/**
 * ساخت برنامهٔ اقساط مساوی. باقیماندهٔ تقسیم (اگر مبلغ کل بر تعداد قسط بخش‌پذیر نباشد) به آخرین قسط اضافه می‌شود
 * تا جمع دقیقاً برابر مبلغ کل بماند.
 * @param {{startDate:string, count:number, frequencyUnit:"day"|"month", frequencyEvery?:number, totalRial:number}} c
 * @returns {{index:number, dueDate:string, amountRial:number}[]}
 */
export function buildEqualInstallments(c) {
  const count = Math.max(1, Math.floor(c.count));
  const every = Math.max(1, Math.floor(c.frequencyEvery || 1));
  const per = Math.floor(c.totalRial / count);
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    const dueDate = c.frequencyUnit === "month" ? addJalaliMonths(c.startDate, i * every) : addDays(c.startDate, i * every);
    rows.push({ index: i + 1, dueDate, amountRial: per });
  }
  rows[rows.length - 1].amountRial += c.totalRial - per * count;
  return rows;
}

/**
 * @typedef {Object} DebtInstallmentInput
 * @property {number} index
 * @property {string} dueDate
 * @property {number} amountRial
 */
/**
 * @param {Object} c
 * @param {DebtInstallmentInput[]} c.installments از قبل ساخته‌شده (مساوی یا کاملاً دلخواه)
 * @param {{date:string, amountRial:number}[]} [c.payments]
 * @param {number} [c.penaltyRatePct]
 * @param {"monthly"|"once"} [c.penaltyMode]
 * @param {number} [c.graceDays]
 * @param {string} c.asOf
 */
export function computeDebtSchedule(c) {
  const list = [...(c.installments || [])].sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.index - b.index));
  const rate = Number(c.penaltyRatePct || 0);
  const mode = c.penaltyMode === "once" ? "once" : "monthly";
  const grace = Math.max(0, Math.floor(c.graceDays || 0));
  const payments = (c.payments || []).filter((p) => p && p.amountRial > 0);
  const totalPaid = payments.reduce((s, p) => s + Math.round(p.amountRial), 0);

  let pool = totalPaid;
  const rows = [];
  for (const it of list) {
    const amountRial = Math.round(it.amountRial);
    const paidRial = Math.min(pool, amountRial);
    pool -= paidRial;
    const remainingRial = amountRial - paidRial;
    const isDue = daysBetween(it.dueDate, c.asOf) >= 0;
    const lateDays = daysBetween(addDays(it.dueDate, grace), c.asOf);
    let lateMonths = 0;
    let penaltyRial = 0;
    if (remainingRial > 0 && lateDays > 0) {
      lateMonths = countLatePeriods(addDays(it.dueDate, grace), c.asOf, mode);
      penaltyRial = Math.round((remainingRial * rate * lateMonths) / 100);
    }
    let status;
    if (remainingRial === 0) status = "PAID";
    else if (!isDue) status = "UPCOMING";
    else if (lateDays > 0) status = paidRial > 0 ? "PARTIAL_LATE" : "LATE";
    else status = paidRial > 0 ? "PARTIAL" : "DUE";
    rows.push({ index: it.index, dueDate: it.dueDate, amountRial, paidRial, remainingRial, isDue, lateDays: Math.max(0, lateDays), lateMonths, penaltyRial, status });
  }

  const dueSoFar = rows.filter((x) => x.isDue);
  const shortfallRial = dueSoFar.reduce((s, x) => s + x.remainingRial, 0);
  const penaltyRial = rows.reduce((s, x) => s + x.penaltyRial, 0);
  const next = rows.find((x) => x.remainingRial > 0 && !x.isDue) || null;
  const firstUnpaidDue = dueSoFar.find((x) => x.remainingRial > 0) || null;
  const totalPrincipal = list.reduce((s, x) => s + Math.round(x.amountRial), 0);

  return {
    installments: rows,
    totals: {
      principalRial: totalPrincipal,
      dueSoFarRial: dueSoFar.reduce((s, x) => s + x.amountRial, 0),
      paidRial: totalPaid,
      overpaidRial: pool,
      shortfallRial,
      penaltyRial,
      payableNowRial: shortfallRial + penaltyRial,
      lateCount: rows.filter((x) => x.status === "LATE" || x.status === "PARTIAL_LATE").length,
      paidCount: rows.filter((x) => x.status === "PAID").length,
      nextDueDate: next ? next.dueDate : null,
      nextDueRial: next ? next.remainingRial : 0,
      oldestUnpaidDate: firstUnpaidDue ? firstUnpaidDue.dueDate : null,
      endDate: list.length ? list[list.length - 1].dueDate : c.asOf,
    },
  };
}
