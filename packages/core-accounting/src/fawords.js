// تبدیل عدد نوشته‌شده با حروف فارسی به عدد (مثلاً «یک میلیارد و دویست میلیون» → ۱,۲۰۰,۰۰۰,۰۰۰)
const ONES = { صفر: 0, یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9 };
const TEENS = { ده: 10, یازده: 11, دوازده: 12, سیزده: 13, چهارده: 14, پانزده: 15, شانزده: 16, هفده: 17, هجده: 18, نوزده: 19 };
const TENS = { بیست: 20, سی: 30, چهل: 40, پنجاه: 50, شصت: 60, هفتاد: 70, هشتاد: 80, نود: 90 };
const HUNDREDS = { صد: 100, دویست: 200, سیصد: 300, چهارصد: 400, پانصد: 500, ششصد: 600, هفتصد: 700, هشتصد: 800, نهصد: 900 };
const SCALE = { هزار: 1e3, میلیون: 1e6, میلیارد: 1e9, تریلیون: 1e12 };
const ALL_WORDS = new Set([...Object.keys(ONES), ...Object.keys(TEENS), ...Object.keys(TENS), ...Object.keys(HUNDREDS), ...Object.keys(SCALE)]);

export function isNumberWord(w) {
  return ALL_WORDS.has(w);
}
/** @param {string[]} words توکن‌های عدد (بدون «و») */
export function wordsToNumber(words) {
  if (words.length === 0) return null;
  let total = 0;
  let current = 0;
  for (const w of words) {
    if (w in HUNDREDS) current += HUNDREDS[w];
    else if (w in TENS) current += TENS[w];
    else if (w in TEENS) current += TEENS[w];
    else if (w in ONES) current += ONES[w];
    else if (w in SCALE) {
      current = current === 0 ? 1 : current;
      total += current * SCALE[w];
      current = 0;
    } else return null;
  }
  return total + current;
}

/**
 * عددهای نوشته‌شده با حروف را در متن با رقم جایگزین می‌کند؛ بقیهٔ متن (فاصله‌ها و کلمات دیگر) دست‌نخورده می‌ماند.
 * «و» فقط وقتی بخشی از عدد حساب می‌شود که هم قبل و هم بعدش یک کلمهٔ عددی باشد.
 * @param {string} text
 */
export function digitizeWordNumbers(text) {
  const parts = text.split(/(\s+)/); // [کلمه, فاصله, کلمه, فاصله, ...] طول همیشه فرد
  const isWordTok = (idx) => idx >= 0 && idx < parts.length && idx % 2 === 0 && parts[idx] !== "";
  let out = "";
  let i = 0;
  while (i < parts.length) {
    // اگر این کلمه یک واحد مقیاس (هزار/میلیون/...) باشد و بلافاصله بعد از یک رقم آمده («۱۵ میلیون»)،
    // اصلاً شروع به تبدیل نکن؛ همان‌جا تمام می‌شود تا کلمات عددی بعدی (مثلاً عدد جمله‌ی بعدی) با آن قاطی نشوند.
    const prevIsDigitHere = isWordTok(i - 2) && /^[0-9۰-۹]+$/.test(parts[i - 2]);
    if (isWordTok(i) && parts[i] in SCALE && prevIsDigitHere) {
      out += parts[i];
      i += 1;
      continue;
    }
    if (isWordTok(i) && isNumberWord(parts[i])) {
      const run = [parts[i]];
      let acceptedEnd = i + 1;
      let cursor = i + 2;
      while (true) {
        if (isWordTok(cursor) && isNumberWord(parts[cursor])) {
          run.push(parts[cursor]);
          acceptedEnd = cursor + 1;
          cursor += 2;
          continue;
        }
        if (isWordTok(cursor) && parts[cursor] === "و" && isWordTok(cursor + 2) && isNumberWord(parts[cursor + 2])) {
          run.push(parts[cursor + 2]);
          acceptedEnd = cursor + 3;
          cursor += 4;
          continue;
        }
        break;
      }
      const n = wordsToNumber(run);
      if (n !== null) {
        // اگر در عدد یک واحد مقیاس (هزار/میلیون/میلیارد) بود، به‌جای رقم مطلق، «ضریب + همان واحد» برگردان
        // (مثلاً «یک میلیارد و دویست میلیون» → «1.2 میلیارد») تا با فرمت «عدد + واحد» که بقیهٔ تحلیل‌گر
        // می‌فهمد یکی باشد و دوبار در واحد ضرب نشود.
        const scaleWord = [...run].reverse().find((w) => w in SCALE);
        if (scaleWord) {
          const coeff = n / SCALE[scaleWord];
          const coeffStr = Number.isInteger(coeff) ? String(coeff) : String(Math.round(coeff * 1000) / 1000);
          out += `${coeffStr} ${scaleWord}`;
        } else {
          out += String(n);
        }
        i = acceptedEnd;
        continue;
      }
    }
    out += parts[i];
    i += 1;
  }
  return out;
}
