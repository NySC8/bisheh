import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRent } from "../src/rent.js";
import { parseRentText, amountToRial, parseDocText } from "../src/smart.js";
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

test("اعداد نوشته‌شده با حروف (میلیارد مرکب)", () => {
  const p1 = parseRentText("احمد مغازه رو رهن کرده، یک میلیارد و دویست میلیون رهن، ماهیانه باید پانزده میلیون بده، یک ساله");
  assert.equal(p1.party, "احمد");
  assert.equal(p1.property, "مغازه");
  assert.equal(amountToRial(p1.deposit, "million"), 12_000_000_000);
  assert.equal(amountToRial(p1.monthly, "million"), 150_000_000);
  assert.equal(p1.months, 12);

  const p2 = parseRentText("مریم واحد ۵ رو رهن کرد، دویست و پنجاه میلیون رهن و ماهی سه میلیون");
  assert.equal(p2.property, "واحد 5");
  assert.equal(amountToRial(p2.deposit, "million"), 2_500_000_000); // ۲۵۰ میلیون تومان
  assert.equal(amountToRial(p2.monthly, "million"), 30_000_000); // ۳ میلیون تومان

  // رقم + واحد (نه حرفی) هنوز درست کار کند
  const p3 = parseRentText("رضا ۱ میلیارد رهن کرد ماهیانه ۱۰ میلیون");
  assert.equal(amountToRial(p3.deposit, "million"), 10_000_000_000);
});

test("parseDocText: تشخیص نوع سند و مبلغ", () => {
  const e = parseDocText("امروز بابت خرید لوازم اداری ۲ میلیون پرداخت کردم");
  assert.equal(e.kind, "expense");
  assert.equal(amountToRial(e.amount, "million"), 20_000_000);

  const b = parseDocText("از علی ۵۰۰ هزار قرض گرفتم");
  assert.equal(b.kind, "borrow");
  assert.equal(b.party, "علی");
});
