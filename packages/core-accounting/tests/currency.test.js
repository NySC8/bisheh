import { test } from "node:test";
import assert from "node:assert/strict";
import { rialToDisplay, displayToRial, formatMoney, RIAL_PER_TOMAN } from "../src/currency.js";

test("هر تومان دقیقاً ۱۰ ریال است", () => {
  assert.equal(RIAL_PER_TOMAN, 10);
});

test("تبدیل ریال به تومان برای نمایش", () => {
  assert.equal(rialToDisplay(1250, "TOMAN"), 125);
  assert.equal(rialToDisplay(1250, "RIAL"), 1250);
});

test("تبدیل ورودی تومان کاربر به ریال صحیح برای ذخیره", () => {
  assert.equal(displayToRial(125, "TOMAN"), 1250);
  assert.equal(displayToRial(1250, "RIAL"), 1250);
});

test("ورودی تومان با اعشار معتبر (مثلاً ۱۲۳.۵ تومان) به ریال صحیح تبدیل می‌شود", () => {
  assert.equal(displayToRial(123.5, "TOMAN"), 1235);
});

test("ورودی که منجر به کسر ریال شود رد می‌شود", () => {
  assert.throws(() => displayToRial(123.45, "TOMAN"));
});

test("رفت و برگشت تومان<->ریال بدون خطای تجمعی", () => {
  for (let toman = 0; toman < 10000; toman += 7) {
    const rial = displayToRial(toman, "TOMAN");
    const back = rialToDisplay(rial, "TOMAN");
    assert.equal(back, toman);
  }
});

test("قالب‌بندی مبلغ برای نمایش شامل واحد است", () => {
  assert.match(formatMoney(10000, "TOMAN"), /تومان/);
  assert.match(formatMoney(10000, "RIAL"), /ریال/);
});
