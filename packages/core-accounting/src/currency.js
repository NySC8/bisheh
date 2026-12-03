// واحد ذخیره‌سازی داخلی همیشه "ریال" به صورت عدد صحیح (BigInt-safe) است.
// تومان صرفاً یک نمای نمایشی (display unit) است: ۱ تومان = ۱۰ ریال.
// با نگه‌داشتن یک منبع واحد (ریال صحیح) هیچ خطای گرد کردن تجمعی رخ نمی‌دهد.

export const RIAL_PER_TOMAN = 10;

/** @typedef {"RIAL"|"TOMAN"} CurrencyUnit */

/**
 * تبدیل مقدار ریال (عدد صحیح) به مقدار نمایشی بر اساس واحد انتخابی.
 * @param {number} rialAmount
 * @param {CurrencyUnit} unit
 * @returns {number}
 */
export function rialToDisplay(rialAmount, unit) {
  assertIntegerRial(rialAmount);
  if (unit === "RIAL") return rialAmount;
  if (unit === "TOMAN") return rialAmount / RIAL_PER_TOMAN;
  throw new Error(`واحد پول نامعتبر: ${unit}`);
}

/**
 * تبدیل مقدار واردشده توسط کاربر (در واحد انتخابی) به ریال صحیح برای ذخیره.
 * اگر کاربر در حالت تومان عددی با اعشار وارد کند (مثلاً ۱۲۳.۵ تومان)، به ریال صحیح (۱۲۳۵) تبدیل می‌شود.
 * @param {number} amount
 * @param {CurrencyUnit} unit
 * @returns {number} مقدار صحیح ریال
 */
export function displayToRial(amount, unit) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new Error("مبلغ وارد شده معتبر نیست");
  }
  let rial;
  if (unit === "RIAL") {
    rial = amount;
  } else if (unit === "TOMAN") {
    rial = amount * RIAL_PER_TOMAN;
  } else {
    throw new Error(`واحد پول نامعتبر: ${unit}`);
  }
  const rounded = Math.round(rial);
  if (Math.abs(rounded - rial) > 1e-6) {
    throw new Error("مبلغ وارد شده منجر به کسر ریال می‌شود و رد شد");
  }
  return rounded;
}

/**
 * قالب‌بندی عدد ریال ذخیره‌شده برای نمایش به کاربر، با جداکننده هزارگان و برچسب واحد.
 * @param {number} rialAmount
 * @param {CurrencyUnit} unit
 * @returns {string}
 */
export function formatMoney(rialAmount, unit) {
  const display = rialToDisplay(rialAmount, unit);
  const formatted = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: unit === "TOMAN" ? 1 : 0,
  }).format(display);
  const label = unit === "TOMAN" ? "تومان" : "ریال";
  return `${formatted} ${label}`;
}

function assertIntegerRial(value) {
  if (!Number.isInteger(value)) {
    throw new Error("مقادیر ذخیره‌شده باید همیشه ریال صحیح باشند (بدون اعشار)");
  }
}
