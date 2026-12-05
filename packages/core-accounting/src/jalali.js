// تقویم جلالی (شمسی) — الگوریتم استاندارد jalaali (بدون وابستگی خارجی).
// همهٔ تاریخ‌های ذخیره‌شده در دیتابیس میلادی (ISO: YYYY-MM-DD) هستند؛ فقط نمایش و ورودی جلالی است.

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
const div = (a, b) => ~~(a / b);
const mod = (a, b) => a - ~~(a / b) * b;

export const JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

function jalCal(jy) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jm;
  let jump = 0;
  if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error("سال جلالی نامعتبر: " + jy);
  for (let i = 1; i < bl; i += 1) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn) {
  const g = d2g(jdn);
  let jy = g.gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(g.gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function isJalaliLeap(jy) {
  return jalCal(jy).leap === 0;
}
export function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

const pad = (n) => String(n).padStart(2, "0");

/** @param {string} iso YYYY-MM-DD (میلادی) */
export function isoToJalali(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) throw new Error("تاریخ نامعتبر: " + iso);
  return d2j(g2d(y, m, d));
}
/** تاریخ جلالی → ISO میلادی */
export function jalaliToIso(jy, jm, jd) {
  const g = d2g(j2d(jy, jm, jd));
  return `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`;
}
/** مثلاً ۱۴۰۵/۰۲/۱۵ با اعداد لاتین: 1405/02/15 */
export function formatJalali(iso) {
  if (!iso) return "";
  const j = isoToJalali(iso);
  return `${j.jy}/${pad(j.jm)}/${pad(j.jd)}`;
}
/** مثلاً «۱۵ اردیبهشت ۱۴۰۵» */
export function formatJalaliLong(iso) {
  if (!iso) return "";
  const j = isoToJalali(iso);
  return `${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`;
}
/** افزودن n ماه جلالی؛ اگر روز در ماه مقصد نباشد (مثلاً ۳۱ شهریور) به آخر ماه می‌رود. */
export function addJalaliMonths(iso, n) {
  const j = isoToJalali(iso);
  const total = j.jy * 12 + (j.jm - 1) + n;
  const jy = Math.floor(total / 12);
  const jm = (total % 12) + 1;
  const jd = Math.min(j.jd, jalaliMonthLength(jy, jm));
  return jalaliToIso(jy, jm, jd);
}
/** اختلاف روز (b - a) بین دو تاریخ ISO */
export function daysBetween(a, b) {
  const t = (s) => {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86400000);
}
export function addDays(iso, n) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
/** امروز به وقت دستگاه (نه UTC) به صورت ISO */
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
