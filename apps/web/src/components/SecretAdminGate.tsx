import { useRef, useState, type ReactNode } from "react";
import { storeGet, storeSet } from "../lib/storage";
import { Sheet } from "./Sheet";
import { Field } from "./Fields";

// در پشتی مخفی برای پنل مدیریت مرکزی: روی عنوان برنامه ۵ بار در کمتر از ۵ ثانیه ضربه بزنید.
// مهم: این فقط «پنهان‌سازی» دکمه از کاربر عادی است، نه یک لایهٔ امنیتی واقعی — چون این کد در خود برنامه (APK)
// است، هرکسی که فایل را باز کند می‌تواند آن را پیدا کند. امنیت واقعی همچنان با نقش واقعی کاربر در دیتابیس
// (profiles.role = super_admin) و قوانین RLS سمت سرور تضمین می‌شود؛ ورود از این در فقط «لینک پنل» را نشان می‌دهد.
const U_HASH = "26222e73d279be989360ff7b7c92db4b85a6f7f4cc519f9884bea233838f618b";
const P_HASH = "d10ea6e0abcdc18b35c489a787f71cc4f36097ef5bef558fd423b620036b757f";
const KEY = "bisheh.secretadmin.v1";

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function isSecretUnlocked(): Promise<boolean> {
  return (await storeGet(KEY)) === "1";
}
export async function lockSecretAdmin(): Promise<void> {
  await storeSet(KEY, "0");
}

export function SecretTapZone({ children }: { children: ReactNode }) {
  const taps = useRef<number[]>([]);
  const [open, setOpen] = useState(false);

  function onTap() {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 5000), now];
    if (taps.current.length >= 5) {
      taps.current = [];
      setOpen(true);
    }
  }

  return (
    <>
      <span onClick={onTap} style={{ display: "contents" }}>
        {children}
      </span>
      {open && <SecretLogin onClose={() => setOpen(false)} />}
    </>
  );
}

function SecretLogin({ onClose }: { onClose: () => void }) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    const [uh, ph] = await Promise.all([sha256(u.trim()), sha256(p)]);
    if (uh === U_HASH && ph === P_HASH) {
      await storeSet(KEY, "1");
      window.location.hash = "#/admin";
      window.location.reload();
    } else {
      setErr("نام کاربری یا رمز اشتباه است");
    }
  }
  return (
    <Sheet title="ورود مدیریت" onClose={onClose}>
      <Field label="نام کاربری">
        <input className="input ltr" value={u} onChange={(e) => setU(e.target.value)} autoFocus />
      </Field>
      <Field label="رمز عبور">
        <input className="input ltr" type="password" value={p} onChange={(e) => setP(e.target.value)} />
      </Field>
      {err && <p className="msg-err">{err}</p>}
      <button type="button" className="btn btn-primary btn-block" onClick={submit}>
        ورود
      </button>
    </Sheet>
  );
}
