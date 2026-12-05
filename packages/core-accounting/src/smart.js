// تحلیل جملهٔ فارسی آزاد برای پر کردن خودکار فرم قرارداد، مثلاً:
// «احمد مغازه رو رهن کرده، ۳۰۰ رهن، ۱ ساله، ماهیانه باید ۷ بده، این ماه ۳ داده و ۴ درصد جریمه»
// خروجی فقط پیشنهاد است؛ کاربر قبل از ذخیره فرم را می‌بیند و اصلاح می‌کند.

const FA = "۰۱۲۳۴۵۶۷۸۹";
const AR = "٠١٢٣٤٥٦٧٨٩";
export function normalizeDigits(s) {
  return String(s)
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/[٬,]/g, "")
    .replace(/٫/g, ".");
}

const WORD_NUM = { "یک": 1, "دو": 2, "سه": 3, "چهار": 4, "پنج": 5, "شش": 6, "هفت": 7, "هشت": 8, "نه": 9, "ده": 10, "یازده": 11, "دوازده": 12 };
const PROPS = ["مغازه", "مغازهٔ", "واحد", "آپارتمان", "خانه", "دفتر", "انبار", "زمین", "ملک", "ویلا", "مجتمع", "سوییت", "پارکینگ", "باغ"];
const NUM = "(\\d+(?:\\.\\d+)?)";
const UNIT = "(میلیارد|میلیون|هزار)?";
const MULT = { "میلیارد": 1e9, "میلیون": 1e6, "هزار": 1e3 };

/** @returns {{value:number, unit:string|null}|null} مقدار خام و واحد گفته‌شده (اگر گفته شده) */
function amountFrom(m, numIdx, unitIdx) {
  if (!m) return null;
  const unit = m[unitIdx] || null;
  return { value: Number(m[numIdx]), unit };
}

export function parseRentText(input) {
  const raw = String(input || "");
  const t = normalizeDigits(raw).replace(/[،؛]/g, " ، ");
  const out = { party: null, property: null, deposit: null, monthly: null, months: null, penaltyRatePct: null, paidNow: null };

  // رهن / ودیعه — ابتدا «رهن <عدد>»، چون «واحد ۲ رهن ...» نباید ۲ را مبلغ بگیرد؛ سپس «<عدد> رهن»
  let m = t.match(new RegExp("(?:رهن|ودیعه)\\s*(?:کرده|کرد|گذاشته)?\\s*(?:،)?\\s*" + NUM + "\\s*" + UNIT + "(?!\\s*(?:ساله|سال|ماهه|ماه))"));
  if (m) out.deposit = amountFrom(m, 1, 2);
  else {
    m = t.match(new RegExp(NUM + "\\s*" + UNIT + "\\s*(?:تومان|تومن)?\\s*(?:رهن|ودیعه)"));
    if (m) out.deposit = amountFrom(m, 1, 2);
  }

  // اجارهٔ ماهانه
  m = t.match(new RegExp("(?:ماهیانه|ماهانه|ماهی(?!انه)|اجاره(?:\\s*ماهیانه|\\s*ماهانه)?)[^\\d]{0,14}?" + NUM + "\\s*" + UNIT));
  if (m) out.monthly = amountFrom(m, 1, 2);

  // مدت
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

  // درصد جریمه
  m = t.match(new RegExp(NUM + "\\s*(?:درصد|٪|%)"));
  if (m) out.penaltyRatePct = Number(m[1]);

  // پرداختیِ تاکنون
  m = t.match(new RegExp(NUM + "\\s*" + UNIT + "\\s*(?:تومان|تومن)?\\s*(?:داده|داد|پرداخت\\s*کرده|پرداخت\\s*کرد|واریز\\s*کرده|واریز\\s*کرد)"));
  if (m) out.paidNow = amountFrom(m, 1, 2);

  // ملک
  for (const p of PROPS) {
    if (t.includes(p)) {
      out.property = p.replace("ٔ", "");
      break;
    }
  }
  // نام طرف حساب: اولین کلمهٔ فارسی که کلیدواژه نیست
  const stop = new Set([...PROPS, "رهن", "اجاره", "ماهیانه", "ماهانه", "این", "ماه", "باید", "بده", "داده", "رو", "را", "که", "یک", "دو", "سه"]);
  const words = t.split(/\s+/).filter((w) => w && !/\d/.test(w) && w !== "،");
  const name = words.find((w) => !stop.has(w) && /^[\u0600-\u06FF]+$/.test(w));
  if (name) out.party = name;

  return out;
}

/** تبدیل مقدار خام + واحد گفته‌شده به ریال؛ اگر واحد نگفته شد، defaultUnit ("toman"|"thousand"|"million") اعمال می‌شود. */
export function amountToRial(a, defaultUnit) {
  if (!a) return null;
  const base = a.unit ? MULT[a.unit] : { toman: 1, thousand: 1e3, million: 1e6 }[defaultUnit || "million"];
  return Math.round(a.value * base * 10);
}
