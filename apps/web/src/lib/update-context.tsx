import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { checkForUpdate, type UpdateCheck, type UpdateInfo } from "./updater";
import { isNative } from "./platform";
import { storeGet, storeSet } from "./storage";

interface UpdateState {
  info: UpdateInfo | null; // نسخهٔ جدید (اگر هست)
  checking: boolean;
  lastResult: UpdateCheck | null;
  check: () => Promise<UpdateCheck>;
}
const Ctx = createContext<UpdateState>({ info: null, checking: false, lastResult: null, check: async () => ({ status: "latest" }) });
export const useUpdate = () => useContext(Ctx);

const KEY_LAST = "bisheh.update.lastcheck";

export function UpdateProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [lastResult, setLastResult] = useState<UpdateCheck | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    const r = await checkForUpdate();
    setLastResult(r);
    setInfo(r.status === "newer" ? r.info : null);
    setChecking(false);
    await storeSet(KEY_LAST, String(Date.now()));
    return r;
  }, []);

  // بررسی خودکار هنگام باز شدن برنامه (حداکثر هر ۶ ساعت یک بار) — فقط روی گوشی
  useEffect(() => {
    if (!isNative) return;
    storeGet(KEY_LAST).then((v) => {
      if (!v || Date.now() - Number(v) > 6 * 3600 * 1000) void check();
    });
  }, [check]);

  return <Ctx.Provider value={{ info, checking, lastResult, check }}>{children}</Ctx.Provider>;
}
