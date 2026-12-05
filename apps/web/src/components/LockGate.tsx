import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { biometricAuth, biometricInfo, clearLock, DEFAULT_LOCK, loadLock, lockedUntil, recordFail, resetFail, verifyPin, type LockConfig } from "../lib/lock";
import { onVisibility } from "../lib/platform";
import { Icon } from "./Icon";

interface LockApi {
  config: LockConfig;
  setConfig: (c: LockConfig) => void;
  lockNow: () => void;
  /** اجرای یک پنجرهٔ سیستمی (بیومتریک، اشتراک‌گذاری) بدون اینکه برگشت از آن، قفل خودکار را فعال کند */
  guard: <T>(fn: () => Promise<T>) => Promise<T>;
}
const Ctx = createContext<LockApi>({ config: DEFAULT_LOCK, setConfig: () => undefined, lockNow: () => undefined, guard: (fn) => fn() });
export const useLock = () => useContext(Ctx);

export function LockGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const [config, setConfig] = useState<LockConfig | null>(null);
  const [locked, setLocked] = useState(true);
  const hiddenAt = useRef<number | null>(null);
  const busy = useRef(false); // هنگام نمایش پنجرهٔ بیومتریک، «پس‌زمینه رفتن» را نادیده بگیر

  useEffect(() => {
    loadLock().then((c) => {
      setConfig(c);
      setLocked(c.enabled);
    });
  }, []);

  // قفل خودکار پس از ماندن در پس‌زمینه
  useEffect(() => {
    return onVisibility((visible) => {
      if (busy.current) return;
      if (!visible) {
        hiddenAt.current = Date.now();
        return;
      }
      const t = hiddenAt.current;
      hiddenAt.current = null;
      if (t !== null && config?.enabled && Date.now() - t >= config.delaySec * 1000) setLocked(true);
    });
  }, [config]);

  const lockNow = useCallback(() => setLocked(true), []);
  const guard = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    busy.current = true;
    try {
      return await fn();
    } finally {
      hiddenAt.current = null;
      setTimeout(() => {
        busy.current = false;
      }, 800);
    }
  }, []);

  if (config === null || loading) return null;
  const needLock = !!session && config.enabled && locked;

  return (
    <Ctx.Provider value={{ config, setConfig, lockNow, guard }}>
      {needLock ? (
        <LockScreen
          config={config}
          busyRef={busy}
          onUnlock={() => {
            hiddenAt.current = null;
            setLocked(false);
          }}
          onForgot={async () => {
            await clearLock();
            setConfig({ ...DEFAULT_LOCK });
            setLocked(false);
            await supabase.auth.signOut();
          }}
        />
      ) : (
        children
      )}
    </Ctx.Provider>
  );
}

function LockScreen({
  config,
  busyRef,
  onUnlock,
  onForgot,
}: {
  config: LockConfig;
  busyRef: React.MutableRefObject<boolean>;
  onUnlock: () => void;
  onForgot: () => void;
}) {
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const [wait, setWait] = useState(0);
  const [bioOk, setBioOk] = useState(false);
  const [confirmForgot, setConfirmForgot] = useState(false);
  const tried = useRef(false);

  const tryBio = useCallback(async () => {
    busyRef.current = true;
    const ok = await biometricAuth("ورود به بیشه");
    // کمی صبر تا رویداد برگشت از پنجرهٔ سیستم تمام شود
    setTimeout(() => {
      busyRef.current = false;
    }, 600);
    if (ok) {
      await resetFail();
      onUnlock();
    }
  }, [busyRef, onUnlock]);

  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    if (!config.biometric) return;
    biometricInfo().then((i) => {
      setBioOk(i.available);
      if (i.available) tryBio();
    });
  }, [config.biometric, tryBio]);

  useEffect(() => {
    lockedUntil().then((u) => setWait(Math.max(0, Math.ceil((u - Date.now()) / 1000))));
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function press(d: string) {
    if (wait > 0 || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length < 4) return;
    if (await verifyPin(next, config)) {
      await resetFail();
      onUnlock();
      return;
    }
    const until = await recordFail();
    setShake(true);
    setTimeout(() => {
      setShake(false);
      setPin("");
    }, 420);
    if (until > Date.now()) setWait(Math.ceil((until - Date.now()) / 1000));
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  return (
    <div className="lock">
      <div className="auth-logo">ب</div>
      <h2>بیشه قفل است</h2>
      <p style={{ opacity: 0.8, margin: 0 }}>{wait > 0 ? `چند بار اشتباه زدید؛ ${wait} ثانیه صبر کنید` : "رمز ۴ رقمی را وارد کنید"}</p>
      <div className={`dots${shake ? " shake" : ""}`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < pin.length ? "on" : ""} />
        ))}
      </div>
      <div className="keypad">
        {keys.map((k) => (
          <button key={k} type="button" onClick={() => press(k)}>
            {k}
          </button>
        ))}
        {config.biometric && bioOk ? (
          <button type="button" onClick={tryBio} aria-label="اثر انگشت یا چهره">
            <Icon name="finger" />
          </button>
        ) : (
          <button type="button" className="blank" />
        )}
        <button type="button" onClick={() => press("0")}>
          0
        </button>
        <button type="button" onClick={() => setPin((p) => p.slice(0, -1))} aria-label="پاک کردن">
          <Icon name="backspace" />
        </button>
      </div>
      {!confirmForgot ? (
        <button type="button" className="linkbtn" onClick={() => setConfirmForgot(true)}>
          رمز را فراموش کرده‌ام
        </button>
      ) : (
        <div style={{ marginTop: 18, textAlign: "center", maxWidth: 320 }}>
          <p style={{ fontSize: 13.5, opacity: 0.9 }}>برای حذف رمز باید از حساب خارج شوید و دوباره با ایمیل و رمز حساب وارد شوید. اطلاعات شما روی سرور می‌ماند و پاک نمی‌شود.</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <button type="button" className="btn btn-sm" onClick={onForgot}>
              خروج و حذف رمز
            </button>
            <button type="button" className="btn btn-sm btn-ghost" style={{ color: "#fff" }} onClick={() => setConfirmForgot(false)}>
              انصراف
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
