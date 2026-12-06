// تحلیل جملهٔ فارسی آزاد برای پر کردن خودکار فرم قرارداد یا بدهی، مثلاً:
// «احمد مغازه رو رهن کرده، یک میلیارد و دویست میلیون رهن، ماهیانه باید ۷ بده، این ماه ۳ داده و ۴ درصد جریمه»
// این یک تحلیل‌گر مبتنی بر الگوهای رایج فارسی است، نه درک کامل زبان؛ خروجی همیشه پیش‌نویس است و قبل از ذخیره
// در فرم نشان داده می‌شود تا کاربر تأیید/اصلاح کند. برای متن‌های پیچیده یا غیرمعمول، فرم را دستی پر کنید یا
// (در تنظیمات) تحلیل با هوش مصنوعی را با کلید API شخصی خودتان فعال کنید.
import { digitizeWordNumbers } from "./fawords.js";

const FA = "۰۱۲۳۴۵۶۷۸۹";
const AR = "٠١٢٣٤٥٦٧٨٩";
export function normalizeDigits(s) {
  return String(s)
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/[٬,]/g, "")
    .replace(/٫/g, ".");
}

const WORD_NUM = { یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10, یازده: 11, دوازده: 12 };
const PROPS = ["مغازه", "مغازهٔ", "واحد", "آپارتمان", "خانه", "دفتر", "انبار", "زمین", "ملک", "ویلا", "مجتمع", "سوییت", "پارکینگ", "باغ", "کارگاه", "محل کسب"];
const NUM = "(\\d+(?:\\.\\d+)?)";
const UNIT = "(میلیارد|میلیون|هزار)?";
const MULT = { میلیارد: 1e9, میلیون: 1e6, هزار: 1e3 };

/** @returns {{value:number, unit:string|null}|null} */
function amountFrom(m, numIdx, unitIdx) {
  if (!m) return null;
  return { value: Number(m[numIdx]), unit: m[unitIdx] || null };
}

/** پیش‌پردازش: ارقام فارسی/عربی یکدست + اعداد نوشته‌شده با حروف (یک میلیارد و ...) به رقم تبدیل می‌شوند */
function preprocess(input) {
  const digits = normalizeDigits(String(input || ""));
  return digitizeWordNumbers(digits).replace(/[،؛]/g, " ، ");
}

export function parseRentText(input) {
  const t = preprocess(input);
  const out = { party: null, property: null, deposit: null, monthly: null, months: null, penaltyRatePct: null, paidNow: null };

  let m = t.match(new RegExp("(?:رهن|ودیعه)\\s*(?:کرده|کرد|گذاشته|داده|داد)?\\s*(?:،)?\\s*" + NUM + "\\s*" + UNIT + "(?!\\s*(?:ساله|سال|ماهه|ماه|درصد|٪|%))"));
  if (m) out.deposit = amountFrom(m, 1, 2);
  else {
    m = t.match(new RegExp(NUM + "\\s*" + UNIT + "\\s*(?:تومان|تومن)?\\s*(?:رهن|ودیعه)"));
    if (m) out.deposit = amountFrom(m, 1, 2);
  }

  m = t.match(new RegExp("(?:ماهیانه|ماهانه|ماهی(?!انه)|اجاره(?:\\s*ماهیانه|\\s*ماهانه)?)[^\\d]{0,14}?" + NUM + "\\s*" + UNIT));
  if (m) out.monthly = amountFrom(m, 1, 2);

  m = t.match(/(\d+)\s*(ساله|سال)/);
  if (m) out.months = Number(m[1]) * 12;
  else {
    m = t.match(/(\d+)\s*(ماهه|ماه(?![یا]))/);
    if (m) out.months = Number(m[1]);
    else {
      const w = t.match(/(یازده|دوازده|چهار|پنج|هفت|هشت|یک|دو|سه|شش|نه|ده)\s*(ساله|ماهه)/);
      if (w) out.months = WORD_NUM[w[1]] * (w[2] === "ساله" ? 12 : 1);
      else if (/یکساله|یک‌ساله/.test(t)) out.months = 12;
    }
  }

  m = t.match(new RegExp(NUM + "\\s*(?:درصد|٪|%)"));
  if (m) out.penaltyRatePct = Number(m[1]);

  m = t.match(new RegExp(NUM + "\\s*" + UNIT + "\\s*(?:تومان|تومن)?\\s*(?:داده|داد|پرداخت\\s*کرده|پرداخت\\s*کرد|واریز\\s*کرده|واریز\\s*کرد)"));
  if (m) out.paidNow = amountFrom(m, 1, 2);

  for (const p of PROPS) {
    const i = t.indexOf(p);
    if (i === -1) continue;
    // اگر بعد از نام ملک یک عدد کوتاه بیاید (مثل «واحد ۳»)، آن را هم به اسم ملک اضافه کن
    const after = t.slice(i + p.length, i + p.length + 6).match(/^\s*(?:شمارهٔ?|نمره)?\s*(\d{1,3})\b/);
    out.property = (p.replace("ٔ", "") + (after ? " " + after[1] : "")).trim();
    break;
  }
  const stop = new Set([...PROPS, "رهن", "اجاره", "ماهیانه", "ماهانه", "این", "ماه", "باید", "بده", "داده", "رو", "را", "که", "یک", "دو", "سه", "شماره", "نمره"]);
  const words = t.split(/\s+/).filter((w) => w && !/\d/.test(w) && w !== "،");
  const name = words.find((w) => !stop.has(w) && /^[\u0600-\u06FF]+$/.test(w));
  if (name) out.party = name;

  return out;
}

/** تبدیل مقدار خام + واحد گفته‌شده به ریال؛ اگر واحد نگفته شد، defaultUnit اعمال می‌شود. */
export function amountToRial(a, defaultUnit) {
  if (!a) return null;
  const base = a.unit ? MULT[a.unit] : { toman: 1, thousand: 1e3, million: 1e6 }[defaultUnit || "million"];
  return Math.round(a.value * base * 10);
}

// ---------------------------------------------------------------------------
// تحلیل عمومی‌تر برای «ثبت سند هوشمند» (دخل‌وخرج، بدهی، دریافت/پرداخت) — نه فقط رهن.
// خروجی چندمعنایی است چون یک جمله می‌تواند هم خرج باشد هم طلب؛ کاربر در فرم انتخاب نهایی را می‌کند.

const EXPENSE_WORDS = ["خرید", "خرج", "هزینه", "پرداخت کردم", "پرداختم", "دادم", "خریدم"];
const INCOME_WORDS = ["فروش", "فروختم", "درآمد", "گرفتم", "دریافت کردم", "واریز شد"];
const LEND_WORDS = ["قرض داد", "وام داد", "بهش دادم", "طلبکارم", "بدهکاره"]; // من به او بدهکارم نیست؛ او به من بدهکار است
const BORROW_WORDS = ["قرض گرفت", "وام گرفت", "ازش گرفتم", "بدهکارم", "بهش بدهکارم"];

/**
 * @typedef {Object} SmartDocGuess
 * @property {"expense"|"income"|"lend"|"borrow"|null} kind
 * @property {{value:number, unit:string|null}|null} amount
 * @property {string|null} party
 * @property {string|null} note
 */
/** @returns {SmartDocGuess} */
export function parseDocText(input) {
  const raw = String(input || "");
  const t = preprocess(raw);
  let kind = null;
  if (LEND_WORDS.some((w) => t.includes(w))) kind = "lend";
  else if (BORROW_WORDS.some((w) => t.includes(w))) kind = "borrow";
  else if (EXPENSE_WORDS.some((w) => t.includes(w))) kind = "expense";
  else if (INCOME_WORDS.some((w) => t.includes(w))) kind = "income";

  let amount = null;
  const m =
    t.match(new RegExp(NUM + "\\s*" + UNIT + "\\s*(?:تومان|تومن|ریال)?")) ||
    null;
  if (m) amount = amountFrom(m, 1, 2);

  const stop = new Set(["از", "به", "برای", "بابت", "که", "رو", "را", "این", "یک", "دو", "سه"]);
  const words = t.split(/\s+/).filter((w) => w && !/\d/.test(w) && w !== "،");
  const party = words.find((w) => !stop.has(w) && /^[\u0600-\u06FF]{2,}$/.test(w)) || null;

  return { kind, amount, party, note: raw.trim() };
}
