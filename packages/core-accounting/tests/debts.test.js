import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEqualInstallments, computeDebtSchedule } from "../src/debts.js";
import { addDays, jalaliToIso } from "../src/jalali.js";

test("تقسیم مساوی با باقیمانده در قسط آخر", () => {
  const rows = buildEqualInstallments({ startDate: "2026-01-01", count: 3, frequencyUnit: "day", frequencyEvery: 10, totalRial: 1000 });
  assert.equal(rows.length, 3);
  assert.equal(rows[0].amountRial + rows[1].amountRial + rows[2].amountRial, 1000);
  assert.equal(rows[0].dueDate, "2026-01-01");
  assert.equal(rows[1].dueDate, "2026-01-11");
  assert.equal(rows[2].dueDate, "2026-01-21");
});

test("برنامهٔ کاملاً دلخواه (مبلغ‌های نامساوی، فاصلهٔ نامنظم)", () => {
  const installments = [
    { index: 1, dueDate: "2026-01-01", amountRial: 300 },
    { index: 2, dueDate: "2026-02-15", amountRial: 500 },
    { index: 3, dueDate: "2026-04-01", amountRial: 200 },
  ];
  const r = computeDebtSchedule({ installments, payments: [{ date: "2026-01-01", amountRial: 300 }], asOf: "2026-01-20" });
  assert.equal(r.installments[0].status, "PAID");
  assert.equal(r.installments[1].status, "UPCOMING");
  assert.equal(r.totals.principalRial, 1000);
  assert.equal(r.totals.payableNowRial, 0);
});

test("جریمهٔ دیرکرد در بدهی روزانه، با مهلت", () => {
  const installments = buildEqualInstallments({ startDate: "2026-01-01", count: 4, frequencyUnit: "day", frequencyEvery: 15, totalRial: 4_000_000 });
  const r = computeDebtSchedule({ installments, penaltyRatePct: 3, graceDays: 3, asOf: addDays("2026-01-01", 40) });
  // قسط ۱ (۲۰۲۶-۰۱-۰۱) و ۲ (۲۰۲۶-۰۱-۱۶) سررسید گذشته و معوقند؛ قسط ۳ (۳۱-۰۱) هم سررسیدش رسیده
  assert.equal(r.installments[0].status, "LATE");
  assert.equal(r.totals.lateCount >= 2, true);
  assert.equal(r.totals.penaltyRial > 0, true);
});

test("برنامهٔ ماهانهٔ دلخواه با اولین پرداخت جزئی", () => {
  const start = jalaliToIso(1405, 1, 1);
  const installments = buildEqualInstallments({ startDate: start, count: 6, frequencyUnit: "month", frequencyEvery: 2, totalRial: 60_000_000 });
  assert.equal(installments[1].dueDate, jalaliToIso(1405, 3, 1));
  const r = computeDebtSchedule({ installments, payments: [{ date: start, amountRial: 5_000_000 }], asOf: start });
  assert.equal(r.installments[0].paidRial, 5_000_000);
  assert.equal(r.installments[0].status, "PARTIAL");
});
