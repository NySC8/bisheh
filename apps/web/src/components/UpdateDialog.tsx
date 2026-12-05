import { useState } from "react";
import { installUpdate, type UpdateInfo } from "../lib/updater";
import { isAndroid } from "../lib/platform";
import { fmtNum, toFa } from "../lib/format";
import { Sheet } from "./Sheet";

export function UpdateDialog({ info, onClose }: { info: UpdateInfo; onClose: () => void }) {
  const [pct, setPct] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    setMsg(null);
    setPct(0);
    try {
      const r = await installUpdate(info.url, setPct);
      if (r === "needs-permission") {
        setMsg("اجازهٔ «نصب برنامه از این منبع» را برای بیشه روشن کنید، سپس برگردید و دوباره «بروزرسانی» را بزنید.");
        setPct(null);
      } else {
        setMsg("دانلود تمام شد. صفحهٔ نصب اندروید را تأیید کنید؛ اطلاعات شما پاک نمی‌شود.");
      }
    } catch (e) {
      setMsg("دانلود ناموفق بود: " + (e instanceof Error ? e.message : String(e)));
      setPct(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={`نسخهٔ ${toFa(info.version)} آماده است`} onClose={onClose}>
      <p className="muted small">{info.size ? `حجم: ${fmtNum(info.size / 1048576, 1)} مگابایت` : ""}</p>
      {info.notes && (
        <div className="note" style={{ whiteSpace: "pre-wrap", maxHeight: 200, overflowY: "auto", marginBottom: 12 }}>
          {info.notes}
        </div>
      )}
      <div className="note" style={{ marginBottom: 12 }}>
        بروزرسانی روی همین برنامه نصب می‌شود؛ حساب، قراردادها و رمز قفل شما حفظ می‌شود و چیزی پاک نمی‌شود.
      </div>
      {pct !== null && (
        <div style={{ marginBottom: 12 }}>
          <div className="progress">
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="small muted" style={{ marginTop: 4 }}>
            {toFa(pct)}٪
          </p>
        </div>
      )}
      {msg && <p className="msg-warn">{msg}</p>}
      {isAndroid ? (
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={go}>
          {busy ? "در حال دانلود..." : "بروزرسانی همین حالا"}
        </button>
      ) : (
        <p className="muted small">نصب خودکار فقط روی اندروید فعال است. نسخهٔ جدید را از صفحهٔ انتشارها در GitHub دریافت کنید.</p>
      )}
    </Sheet>
  );
}
