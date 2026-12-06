// منطق مشترک جریمهٔ دیرکرد: «چند ماه کامل» از پایان مهلت گذشته است.
// در حالت «یک‌بار»، همین که مهلت بگذرد یک بار جریمه گرفته می‌شود و دیگر زیاد نمی‌شود.
import { addJalaliMonths, daysBetween } from "./jalali.js";

/**
 * @param {string} fromIso تاریخی که مهلت از آن شروع می‌شود (معمولاً سررسید + روزهای مهلت)
 * @param {string} asOfIso تاریخ محاسبه
 * @param {"monthly"|"once"} mode
 */
export function countLatePeriods(fromIso, asOfIso, mode) {
  if (daysBetween(fromIso, asOfIso) <= 0) return 0;
  if (mode === "once") return 1;
  let n = 0;
  while (n < 1200 && daysBetween(addJalaliMonths(fromIso, n + 1), asOfIso) >= 0) n += 1;
  return n;
}
