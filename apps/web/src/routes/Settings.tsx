import { useEffect, useState } from "react";
import { useCurrency } from "../lib/CurrencyContext";
import { THEMES, loadTheme, setTheme as applyThemeChoice } from "../lib/theme";
import { useUpdate } from "../lib/update-context";
import { APP_VERSION, RELEASES_REPO, isNative } from "../lib/platform";
import { biometricAuth, biometricInfo, clearLock, isValidPin, setPin, updateLock, verifyPin } from "../lib/lock";
import { supabase } from "../lib/supabaseClient";
import { saveFile } from "../lib/files";
import { toFa } from "../lib/format";
import { useToast } from "../lib/toast";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { UpdateDialog } from "../components/UpdateDialog";
import { useLock, } from "../components/LockGate";
import { DEFAULT_LOCK } from "../lib/lock";

export default function Settings() {
  const { unit, setUnit } = useCurrency();
  const [themeKey, setThemeKey] = useState("forest");
  useEffect(() => {
    void loadTheme().then(setThemeKey);
  }, []);
  async function pickTheme(k: string) {
    setThemeKey(k);
    await applyThemeChoice(k);
  }
  const toast = useToast();
  const { config, setConfig, guard } = useLock();
  const { info, checking, lastResult, check } = useUpdate();
  const [pinSheet, setPinSheet] = useState<null | "set" | "change">(null);
  const [showUpdate, setShowUpdate] = useState(false);
  const [busyBackup, setBusyBackup] = useState(false);

  async function toggleBiometric(on: boolean) {
    if (!on) return setConfig(await updateLock({ biometric: false }, config));
    const i = await biometricInfo();
    if (!i.available) return toast.show("اثر انگشت/چهره در دسترس نیست: " + i.reason, "err");
    if (!(await guard(() => biometricAuth("تأیید فعال‌سازی اثر انگشت / چهره")))) return toast.show("تأیید انجام نشد", "err");
    setConfig(await updateLock({ biometric: true }, config));
    toast.show("ورود با اثر انگشت/چهره فعال شد");
  }
  async function disableLock() {
    await clearLock();
    setConfig({ ...DEFAULT_LOCK });
    toast.show("قفل برنامه خاموش شد");
  }

  async function doCheck() {
    const r = await check();
    if (r.status === "latest") toast.show("نسخهٔ شما به‌روز است");
    else if (r.status === "error") {
      toast.show(r.reason === "norepo" ? "مخزن انتشار تنظیم نشده است (فقط در نسخه‌های ساخته‌شده با GitHub Actions)" : r.reason === "norelease" ? "هنوز نسخه‌ای منتشر نشده است" : "اتصال به GitHub برقرار نشد", "err");
    } else setShowUpdate(true);
  }

  async function backup() {
    setBusyBackup(true);
    try {
      const [c, p] = await Promise.all([supabase.from("rent_contracts").select("*"), supabase.from("rent_payments").select("*")]);
      if (c.error || p.error) throw new Error((c.error ?? p.error)!.message);
      const data = { app: "bisheh", version: APP_VERSION, exportedAt: new Date().toISOString(), rent_contracts: c.data, rent_payments: p.data };
      await guard(() => saveFile(`bisheh-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), "application/json"));
    } catch (e) {
      toast.show("پشتیبان‌گیری ناموفق: " + (e instanceof Error ? e.message : String(e)), "err");
    } finally {
      setBusyBackup(false);
    }
  }
  async function restore(file: File) {
    setBusyBackup(true);
    try {
      const j = JSON.parse(await file.text()) as { app?: string; rent_contracts?: Record<string, unknown>[]; rent_payments?: Record<string, unknown>[] };
      if (j.app !== "bisheh") throw new Error("این فایل پشتیبان بیشه نیست");
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("ابتدا وارد شوید");
      const cs = (j.rent_contracts ?? []).map((x) => ({ ...x, created_by: uid }));
      const ps = (j.rent_payments ?? []).map((x) => ({ ...x, created_by: uid }));
      if (cs.length) {
        const { error } = await supabase.from("rent_contracts").upsert(cs, { onConflict: "id" });
        if (error) throw new Error(error.message);
      }
      if (ps.length) {
        const { error } = await supabase.from("rent_payments").upsert(ps, { onConflict: "id" });
        if (error) throw new Error(error.message);
      }
      toast.show(`بازیابی شد: ${toFa(cs.length)} قرارداد، ${toFa(ps.length)} پرداخت`);
    } catch (e) {
      toast.show("بازیابی ناموفق: " + (e instanceof Error ? e.message : String(e)), "err");
    } finally {
      setBusyBackup(false);
    }
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <div className="page-head">
        <h1>تنظیمات</h1>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>واحد پول</h2>
        <div className="seg">
          <button type="button" className={unit === "TOMAN" ? "on" : ""} onClick={() => setUnit("TOMAN")}>
            تومان
          </button>
          <button type="button" className={unit === "RIAL" ? "on" : ""} onClick={() => setUnit("RIAL")}>
            ریال
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          فقط نحوهٔ نمایش عوض می‌شود؛ همهٔ داده‌ها در دیتابیس ریال صحیح ذخیره می‌شوند و خطای محاسبه ندارند.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>ظاهر برنامه</h2>
        <div className="row wrap" style={{ gap: 10 }}>
          {THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => pickTheme(t.key)}
              aria-label={t.label}
              style={{
                width: 44, height: 44, borderRadius: "50%", background: t.swatch, border: themeKey === t.key ? "3px solid var(--text)" : "2px solid var(--line)",
                display: "grid", placeItems: "center", flexShrink: 0,
              }}
            >
              {themeKey === t.key && <span style={{ color: "#fff", fontSize: 16 }}>✓</span>}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>{THEMES.find((t) => t.key === themeKey)?.label}</p>
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 8 }}>
          <span style={{ width: 22, height: 22, color: "var(--g-600)", display: "inline-flex" }}>
            <Icon name="lock" />
          </span>
          <h2>قفل برنامه</h2>
        </div>
        {!config.enabled ? (
          <>
            <p className="muted">با رمز ۴ رقمی و اثر انگشت یا چهره، ورود دیگران به برنامه را روی این گوشی ببندید.</p>
            <button type="button" className="btn btn-primary" onClick={() => setPinSheet("set")}>
              فعال‌سازی قفل
            </button>
          </>
        ) : (
          <div className="stack">
            <div className="row-between">
              <span>ورود با اثر انگشت / چهره</span>
              <div className="seg" style={{ minWidth: 120 }}>
                <button type="button" className={config.biometric ? "on" : ""} onClick={() => toggleBiometric(true)}>
                  روشن
                </button>
                <button type="button" className={!config.biometric ? "on" : ""} onClick={() => toggleBiometric(false)}>
                  خاموش
                </button>
              </div>
            </div>
            {!isNative && <p className="small muted">بیومتریک فقط در برنامهٔ اندروید کار می‌کند.</p>}
            <label className="field" style={{ marginBottom: 0 }}>
              <span className="lab">قفل شدن خودکار پس از خروج از برنامه</span>
              <select
                className="select"
                value={config.delaySec}
                onChange={async (e) => setConfig(await updateLock({ delaySec: Number(e.target.value) }, config))}
              >
                <option value={0}>بلافاصله</option>
                <option value={30}>۳۰ ثانیه</option>
                <option value={60}>۱ دقیقه</option>
                <option value={300}>۵ دقیقه</option>
                <option value={1800}>۳۰ دقیقه</option>
              </select>
            </label>
            <div className="row wrap">
              <button type="button" className="btn btn-sm" onClick={() => setPinSheet("change")}>
                تغییر رمز
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={disableLock}>
                خاموش کردن قفل
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 8 }}>
          <span style={{ width: 22, height: 22, color: "var(--g-600)", display: "inline-flex" }}>
            <Icon name="refresh" />
          </span>
          <h2>بروزرسانی</h2>
        </div>
        <p>
          نسخهٔ فعلی: <b className="num">{toFa(APP_VERSION)}</b>
        </p>
        {info ? (
          <button type="button" className="btn btn-primary" onClick={() => setShowUpdate(true)}>
            نسخهٔ {toFa(info.version)} آماده است — بروزرسانی
          </button>
        ) : (
          <button type="button" className="btn btn-soft" disabled={checking} onClick={doCheck}>
            {checking ? "در حال بررسی..." : "بررسی نسخهٔ جدید"}
          </button>
        )}
        {lastResult?.status === "latest" && <p className="small muted" style={{ marginTop: 8 }}>نسخهٔ شما آخرین نسخه است.</p>}
        <p className="small muted" style={{ marginTop: 8 }}>
          بروزرسانی روی همین برنامه نصب می‌شود و اطلاعات، حساب و رمز قفل شما پاک نمی‌شود. {RELEASES_REPO ? `منبع: GitHub ${RELEASES_REPO}` : ""}
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>پشتیبان‌گیری</h2>
        <p className="muted">اطلاعات شما روی سرور ذخیره است؛ برای اطمینان بیشتر یک نسخهٔ JSON از قراردادها و پرداخت‌ها بگیرید یا بازیابی کنید.</p>
        <div className="row wrap">
          <button type="button" className="btn btn-soft btn-sm" disabled={busyBackup} onClick={backup}>
            <Icon name="download" />
            گرفتن پشتیبان
          </button>
          <label className="btn btn-sm" style={{ cursor: "pointer" }}>
            بازیابی از فایل
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void restore(f);
              }}
            />
          </label>
        </div>
      </div>

      {pinSheet && (
        <PinSheet
          mode={pinSheet}
          onClose={() => setPinSheet(null)}
          onDone={(c) => {
            setConfig(c);
            setPinSheet(null);
            toast.show("رمز ذخیره شد");
          }}
          config={config}
        />
      )}
      {showUpdate && info && <UpdateDialog info={info} onClose={() => setShowUpdate(false)} />}
    </div>
  );
}

function PinSheet({
  mode,
  config,
  onClose,
  onDone,
}: {
  mode: "set" | "change";
  config: import("../lib/lock").LockConfig;
  onClose: () => void;
  onDone: (c: import("../lib/lock").LockConfig) => void;
}) {
  const [oldPin, setOldPin] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const digits = (s: string) => s.replace(/\D/g, "").slice(0, 4);

  async function save() {
    setErr(null);
    if (mode === "change" && !(await verifyPin(oldPin, config))) return setErr("رمز فعلی اشتباه است");
    if (!isValidPin(a)) return setErr("رمز باید دقیقاً ۴ رقم باشد");
    if (a !== b) return setErr("تکرار رمز یکسان نیست");
    onDone(await setPin(a, config));
  }
  return (
    <Sheet title={mode === "set" ? "تعیین رمز ۴ رقمی" : "تغییر رمز"} onClose={onClose}>
      {mode === "change" && (
        <label className="field">
          <span className="lab">رمز فعلی</span>
          <input className="input ltr" inputMode="numeric" type="password" value={oldPin} onChange={(e) => setOldPin(digits(e.target.value))} />
        </label>
      )}
      <label className="field">
        <span className="lab">رمز جدید (۴ رقم)</span>
        <input className="input ltr" inputMode="numeric" type="password" value={a} onChange={(e) => setA(digits(e.target.value))} />
      </label>
      <label className="field">
        <span className="lab">تکرار رمز</span>
        <input className="input ltr" inputMode="numeric" type="password" value={b} onChange={(e) => setB(digits(e.target.value))} />
      </label>
      {err && <p className="msg-err">{err}</p>}
      <button type="button" className="btn btn-primary btn-block" onClick={save}>
        ذخیره
      </button>
    </Sheet>
  );
}
