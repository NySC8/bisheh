// محاسبهٔ هوشمند رهن و اجاره: جدول اقساط ماهانه، تخصیص پرداخت‌ها، جریمهٔ دیرکرد.
// همهٔ مبالغ ریال صحیح هستند.
import { addJalaliMonths, daysBetween, addDays } from "./jalali.js";

/**
 * @typedef {Object} RentInput
 * @property {number} monthlyRial        اجارهٔ ماهانه (ریال)
 * @property {number} months             تعداد ماه قرارداد
 * @property {string} startDate          تاریخ شروع (ISO) — سررسید قسط اول همین روز است
 * @property {{date:string, amountRial:number}[]} [payments]
 * @property {number} [penaltyRatePct]   درصد جریمه (مثلاً 4)
 * @property {"monthly"|"once"} [penaltyMode]  monthly: به ازای هر ماه کامل تأخیر | once: یک‌بار از اولین روز دیرکرد
 * @property {number} [graceDays]        مهلت (روز) بعد از سررسید
 * @property {string} asOf               محاسبه تا این تاریخ (ISO)
 */

/**
 * پرداخت‌ها از قدیمی‌ترین قسط به بعد (FIFO) تخصیص داده می‌شوند.
 * جریمه فقط روی «مانده‌ی پرداخت‌نشده»‌ی اقساطی محاسبه می‌شود که سررسید + مهلتشان گذشته باشد.
 * @param {RentInput} c
 */
export function computeRent(c) {
  const monthly = Math.round(c.monthlyRial || 0);
  const months = Math.max(0, Math.floor(c.months || 0));
  const rate = Number(c.penaltyRatePct || 0);
  const mode = c.penaltyMode === "once" ? "once" : "monthly";
  const grace = Math.max(0, Math.floor(c.graceDays || 0));
  const payments = (c.payments || []).filter((p) => p && p.amountRial > 0);
  const totalPaid = payments.reduce((s, p) => s + Math.round(p.amountRial), 0);

  let pool = totalPaid;
  const installments = [];
  for (let i = 0; i < months; i += 1) {
    const dueDate = addJalaliMonths(c.startDate, i);
    const paidRial = Math.min(pool, monthly);
    pool -= paidRial;
    const remainingRial = monthly - paidRial;
    const isDue = daysBetween(dueDate, c.asOf) >= 0;
    const lateDays = daysBetween(addDays(dueDate, grace), c.asOf);
    let lateMonths = 0;
    let penaltyRial = 0;
    if (remainingRial > 0 && lateDays > 0) {
      // monthly: به ازای هر «ماه کامل» تأخیر (ماه جلالی)؛ once: به محض دیرکرد یک‌بار
      if (mode === "once") lateMonths = 1;
      else {
        const from = addDays(dueDate, grace);
        while (lateMonths < 600 && daysBetween(addJalaliMonths(from, lateMonths + 1), c.asOf) >= 0) lateMonths += 1;
      }
      penaltyRial = Math.round((remainingRial * rate * lateMonths) / 100);
    }
    let status;
    if (remainingRial === 0) status = "PAID";
    else if (!isDue) status = "UPCOMING";
    else if (lateDays > 0) status = paidRial > 0 ? "PARTIAL_LATE" : "LATE";
    else status = paidRial > 0 ? "PARTIAL" : "DUE";
    installments.push({
      index: i + 1,
      dueDate,
      amountRial: monthly,
      paidRial,
      remainingRial,
      isDue,
      lateDays: Math.max(0, lateDays),
      lateMonths,
      penaltyRial,
      status,
    });
  }

  const dueSoFar = installments.filter((x) => x.isDue);
  const dueSoFarRial = dueSoFar.reduce((s, x) => s + x.amountRial, 0);
  const shortfallRial = dueSoFar.reduce((s, x) => s + x.remainingRial, 0);
  const penaltyRial = installments.reduce((s, x) => s + x.penaltyRial, 0);
  const next = installments.find((x) => x.remainingRial > 0 && !x.isDue) || null;
  const firstUnpaidDue = dueSoFar.find((x) => x.remainingRial > 0) || null;

  return {
    installments,
    totals: {
      contractTotalRial: monthly * months,
      dueSoFarRial,
      paidRial: totalPaid,
      overpaidRial: pool, // پرداختی بیش از کل قرارداد
      shortfallRial,
      penaltyRial,
      payableNowRial: shortfallRial + penaltyRial,
      lateCount: installments.filter((x) => x.status === "LATE" || x.status === "PARTIAL_LATE").length,
      paidCount: installments.filter((x) => x.status === "PAID").length,
      nextDueDate: next ? next.dueDate : null,
      nextDueRial: next ? next.remainingRial : 0,
      oldestUnpaidDate: firstUnpaidDue ? firstUnpaidDue.dueDate : null,
      endDate: months > 0 ? addJalaliMonths(c.startDate, months) : c.startDate,
    },
  };
}
