import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

// ذخیره‌سازی محلی کوچک (تنظیمات قفل و ...). روی اندروید در Preferences (SharedPreferences) نگه‌داری می‌شود
// که با بروزرسانی برنامه (با همان امضا) پاک نمی‌شود؛ روی وب/دسکتاپ localStorage.
const native = Capacitor.isNativePlatform();

export async function storeGet(key: string): Promise<string | null> {
  try {
    if (native) return (await Preferences.get({ key })).value ?? null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export async function storeSet(key: string, value: string): Promise<void> {
  try {
    if (native) await Preferences.set({ key, value });
    else localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
export async function storeRemove(key: string): Promise<void> {
  try {
    if (native) await Preferences.remove({ key });
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
