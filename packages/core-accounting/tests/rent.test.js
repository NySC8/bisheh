import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRent } from "../src/rent.js";
import { parseRentText, amountToRial } from "../src/smart.js";
import { jalaliToIso, addDays } from "../src/jalali.js";

const T = (n) => n * 1_000_000 * 10; // میلیون تومان → ریال

test("مثال کاربر: ۷ میلیون ماهانه، ۳ داده، ماه بعد هیچ، جریمه ۴٪", () => {
  const start = jalaliToIso(1405, 1, 1);
  const r = computeRent({
    monthlyRial: T(7), months: 12, startDate: start,
    payments: [{ date: start, amountRial: T(3) }],
    penaltyRatePct: 4, penaltyMode: "monthly", graceDays: 0,
    asOf: addDays(jalaliToIso(1405, 2, 1), 1), // یک روز بعد از سررسید قسط دوم
  });
  const [a, b, c] = r.installments;
  assert.equal(a.paidRial, T(3));
  assert.equal(a.remainingRial, T(4));
  assert.equal(a.status, "PARTIAL_LATE");
  assert.equal(a.penaltyRial, Math.round(T(4) * 0.04)); // ۴٪ از ۴ میلیون = ۱۶۰ هزار تومان
  assert.equal(b.paidRial, 0);
  assert.equal(b.status, "LATE");
  assert.equal(b.penaltyRial, 0); // قسط دوم هنوز یک ماه کامل دیرکرد ندارد
  assert.equal(c.status, "UPCOMING");
  assert.equal(r.totals.shortfallRial, T(11));
  assert.equal(r.totals.payableNowRial, T(11) + Math.round(T(4) * 0.04));
});

test("جریمهٔ ماهانه با گذر زمان زیاد می‌شود و حالت once ثابت می‌ماند", () => {
  const start = jalaliToIso(1405, 1, 1);
  const base = { monthlyRial: T(10), months: 1, startDate: start, penaltyRatePct: 5, graceDays: 0 };
  const m = computeRent({ ...base, penaltyMode: "monthly", asOf: addDays(start, 93) });
  const o = computeRent({ ...base, penaltyMode: "once", asOf: addDays(start, 93) });
  assert.equal(m.installments[0].lateMonths, 3);
  assert.equal(m.totals.penaltyRial, Math.round(T(10) * 0.05 * 3));
  assert.equal(o.totals.penaltyRial, Math.round(T(10) * 0.05));
});

test("مهلت، پرداخت کامل و پیش‌پرداخت", () => {
  const start = jalaliToIso(1405, 1, 1);
  const r = computeRent({
    monthlyRial: T(5), months: 3, startDate: start, penaltyRatePct: 4, graceDays: 5,
    payments: [{ date: start, amountRial: T(12) }], asOf: addDays(start, 40),
  });
  assert.equal(r.installments[0].status, "PAID");
  assert.equal(r.installments[1].status, "PAID");
  assert.equal(r.installments[2].paidRial, T(2));
  assert.equal(r.totals.penaltyRial, 0); // سررسید قسط سوم هنوز نرسیده
  const g = computeRent({ monthlyRial: T(5), months: 1, startDate: start, penaltyRatePct: 4, graceDays: 5, asOf: addDays(start, 3) });
  assert.equal(g.totals.penaltyRial, 0); // در مهلت
  assert.equal(g.installments[0].status, "DUE");
});

test("تحلیل جملهٔ فارسی کاربر", () => {
  const p = parseRentText("احمد مغازه رو رهن کرده، ۳۰۰ رهن، ۱ ساله، ماهیانه باید ۷ بده، این ماه ۳ داده و ۴ درصد جریمه");
  assert.equal(p.party, "احمد");
  assert.equal(p.property, "مغازه");
  assert.equal(p.deposit.value, 300);
  assert.equal(p.monthly.value, 7);
  assert.equal(p.months, 12);
  assert.equal(p.paidNow.value, 3);
  assert.equal(p.penaltyRatePct, 4);
  assert.equal(amountToRial(p.deposit, "million"), 3_000_000_000);
  assert.equal(amountToRial({ value: 2, unit: "میلیارد" }, "million"), 20_000_000_000);
});

test("تحلیل جمله: واحدهای گفته‌شده و ارقام فارسی", () => {
  const p = parseRentText("رضا واحد ۲ رهن ۱ میلیارد اجاره ماهانه ۱۵ میلیون شش ماهه ۵ درصد");
  assert.equal(p.party, "رضا");
  assert.equal(amountToRial(p.deposit, "million"), 10_000_000_000);
  assert.equal(amountToRial(p.monthly, "million"), 150_000_000);
  assert.equal(p.months, 6);
  assert.equal(p.penaltyRatePct, 5);
  assert.equal(p.paidNow, null);
});

test("قرارداد بدون دیرکرد و پایان قرارداد", () => {
  const start = jalaliToIso(1405, 1, 1);
  const r = computeRent({ monthlyRial: T(2), months: 3, startDate: start, penaltyRatePct: 4, payments: [{ date: start, amountRial: T(6) }], asOf: addDays(start, 400) });
  assert.equal(r.totals.payableNowRial, 0);
  assert.equal(r.totals.paidCount, 3);
  assert.equal(r.totals.endDate, jalaliToIso(1405, 4, 1));
});
