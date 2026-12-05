import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { storeGet, storeSet, storeRemove } from "./storage";
import { isNative } from "./platform";

// قفل برنامه: رمز ۴ رقمی + اثر انگشت/چهره (بیومتریک). رمز هرگز ذخیره نمی‌شود، فقط هش SHA-256 با salt تصادفی.
// این قفل جلوی باز کردن برنامه توسط دیگران روی همین گوشی را می‌گیرد؛ داده‌ها در سرور با حساب شما محافظت می‌شوند.

export interface LockConfig {
  enabled: boolean;
  salt: string;
  hash: string;
  biometric: boolean;
  delaySec: number; // بعد از چند ثانیه در پس‌زمینه دوباره قفل شود (۰ = همیشه)
}
const KEY = "bisheh.lock.v1";
const KEY_FAIL = "bisheh.lock.fail.v1";

export const DEFAULT_LOCK: LockConfig = { enabled: false, salt: "", hash: "", biometric: false, delaySec: 30 };

export async function loadLock(): Promise<LockConfig> {
  const raw = await storeGet(KEY);
  if (!raw) return { ...DEFAULT_LOCK };
  try {
    return { ...DEFAULT_LOCK, ...(JSON.parse(raw) as Partial<LockConfig>) };
  } catch {
    return { ...DEFAULT_LOCK };
  }
}
async function saveLock(c: LockConfig): Promise<void> {
  await storeSet(KEY, JSON.stringify(c));
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
function randomSalt(): string {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const isValidPin = (pin: string) => /^\d{4}$/.test(pin);

export async function setPin(pin: string, prev: LockConfig): Promise<LockConfig> {
  if (!isValidPin(pin)) throw new Error("رمز باید ۴ رقم باشد");
  const salt = randomSalt();
  const next: LockConfig = { ...prev, enabled: true, salt, hash: await sha256(salt + pin) };
  await saveLock(next);
  await storeRemove(KEY_FAIL);
  return next;
}
export async function verifyPin(pin: string, c: LockConfig): Promise<boolean> {
  if (!c.enabled || !c.hash) return false;
  return (await sha256(c.salt + pin)) === c.hash;
}
export async function updateLock(patch: Partial<LockConfig>, prev: LockConfig): Promise<LockConfig> {
  const next = { ...prev, ...patch };
  await saveLock(next);
  return next;
}
export async function clearLock(): Promise<void> {
  await storeRemove(KEY);
  await storeRemove(KEY_FAIL);
}

// ---- محدودیت تلاش اشتباه: از ۵ اشتباه به بعد، مکث (۳۰ ثانیه، ۶۰، ۱۲۰، ...)
interface FailState {
  count: number;
  until: number;
}
async function loadFail(): Promise<FailState> {
  try {
    return { count: 0, until: 0, ...(JSON.parse((await storeGet(KEY_FAIL)) || "{}") as Partial<FailState>) };
  } catch {
    return { count: 0, until: 0 };
  }
}
export async function lockedUntil(): Promise<number> {
  return (await loadFail()).until;
}
export async function recordFail(): Promise<number> {
  const f = await loadFail();
  f.count += 1;
  if (f.count >= 5) f.until = Date.now() + 30000 * 2 ** Math.min(f.count - 5, 6);
  await storeSet(KEY_FAIL, JSON.stringify(f));
  return f.until;
}
export async function resetFail(): Promise<void> {
  await storeRemove(KEY_FAIL);
}

// ---- بیومتریک
export async function biometricInfo(): Promise<{ available: boolean; reason: string }> {
  if (!isNative) return { available: false, reason: "فقط روی گوشی در دسترس است" };
  try {
    const r = await BiometricAuth.checkBiometry();
    return { available: !!r.isAvailable, reason: r.isAvailable ? "" : String(r.reason || "اثر انگشت/چهره در گوشی تنظیم نشده است") };
  } catch (e) {
    return { available: false, reason: e instanceof Error ? e.message : "نامشخص" };
  }
}
export async function biometricAuth(reason: string): Promise<boolean> {
  try {
    await BiometricAuth.authenticate({
      reason,
      cancelTitle: "انصراف",
      allowDeviceCredential: false,
      androidTitle: "بیشه",
      androidSubtitle: reason,
    });
    return true;
  } catch {
    return false;
  }
}
