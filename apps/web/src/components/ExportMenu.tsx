import { useState } from "react";
import { exportCsv, exportPdf, exportXlsx, type ReportTable } from "../lib/exporter";
import { useToast } from "../lib/toast";
import { Icon } from "./Icon";
import { useLock } from "./LockGate";

/** سه دکمهٔ خروجی PDF / Excel / CSV؛ داده با تابع build در لحظهٔ کلیک ساخته می‌شود */
export function ExportMenu({ build }: { build: () => ReportTable }) {
  const [busy, setBusy] = useState<string | null>(null);
  const { show } = useToast();
  const { guard } = useLock();
  async function run(kind: "pdf" | "xlsx" | "csv") {
    setBusy(kind);
    try {
      const t = build();
      await guard(() => (kind === "pdf" ? exportPdf(t) : kind === "xlsx" ? exportXlsx(t) : exportCsv(t)));
    } catch (e) {
      show("خطا در ساخت خروجی: " + (e instanceof Error ? e.message : String(e)), "err");
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="row wrap">
      {(
        [
          ["pdf", "PDF"],
          ["xlsx", "Excel"],
          ["csv", "CSV"],
        ] as const
      ).map(([k, l]) => (
        <button key={k} type="button" className="btn btn-soft btn-sm" disabled={busy !== null} onClick={() => run(k)}>
          <Icon name="download" />
          {busy === k ? "..." : l}
        </button>
      ))}
    </div>
  );
}
