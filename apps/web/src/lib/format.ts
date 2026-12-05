import { formatJalali, JALALI_MONTHS, isoToJalali, rialToDisplay, type CurrencyUnit } from "@bisheh/core-accounting";

const faDigits = "۰۱۲۳۴۵۶۷۸۹";
export function toFa(s: string | number): string {
  return String(s).replace(/\d/g, (d) => faDigits[Number(d)]);
}
export function fmtNum(n: number, maxFraction = 0): string {
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: maxFraction }).format(n);
}
export function unitLabel(unit: CurrencyUnit): string {
  return unit === "TOMAN" ? "تومان" : "ریال";
}
/** مبلغ کامل با جداکننده: «۷۰٬۰۰۰٬۰۰۰ تومان» */
export function fmtMoney(rial: number, unit: CurrencyUnit): string {
  return `${fmtNum(rialToDisplay(Math.round(rial), unit), unit === "TOMAN" ? 1 : 0)} ${unitLabel(unit)}`;
}
/** مبلغ خلاصه: «۳۰۰ میلیون تومان» (برای کارت‌ها) */
export function fmtShort(rial: number, unit: CurrencyUnit): string {
  const v = rialToDisplay(Math.round(rial), unit);
  const abs = Math.abs(v);
  const lab = unitLabel(unit);
  const trim = (x: number) => fmtNum(Math.round(x * 10) / 10, 1);
  if (abs >= 1e9) return `${trim(v / 1e9)} میلیارد ${lab}`;
  if (abs >= 1e6) return `${trim(v / 1e6)} میلیون ${lab}`;
  return `${fmtNum(v, unit === "TOMAN" ? 1 : 0)} ${lab}`;
}
/** تاریخ جلالی با ارقام فارسی: ۱۴۰۵/۰۲/۱۵ */
export function fmtDate(iso: string | null | undefined): string {
  return iso ? toFa(formatJalali(iso)) : "—";
}
export function fmtMonthYear(iso: string): string {
  const j = isoToJalali(iso);
  return `${JALALI_MONTHS[j.jm - 1]} ${toFa(j.jy)}`;
}
/** ورودی کاربر (ارقام فارسی/عربی/جداکننده) → عدد؛ نامعتبر = NaN */
export function parseNumber(s: string): number {
  const t = s
    .replace(/[۰-۹]/g, (d) => String(faDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[٬,\s]/g, "")
    .replace(/٫/g, ".");
  if (t === "") return NaN;
  return Number(t);
}
export function cmpVersion(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}
