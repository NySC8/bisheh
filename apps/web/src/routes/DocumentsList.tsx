import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { documentErrorHint, receiptUrl, type DocumentRow } from "../lib/documents";
import { fmtDate } from "../lib/format";
import { Icon } from "../components/Icon";
import { useToast } from "../lib/toast";

export default function DocumentsList() {
  const [docs, setDocs] = useState<DocumentRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [onlyPinned, setOnlyPinned] = useState(false);
  const toast = useToast();

  async function load() {
    const { data, error } = await supabase.from("documents").select("*").order("pinned", { ascending: false }).order("taken_at", { ascending: false });
    if (error) return setError(documentErrorHint(error.message));
    setDocs((data ?? []) as DocumentRow[]);
    for (const d of data ?? []) {
      if (d.file_path) void receiptUrl(d.file_path).then((u) => u && setThumbs((p) => ({ ...p, [d.id]: u })));
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function togglePin(d: DocumentRow) {
    const { error } = await supabase.from("documents").update({ pinned: !d.pinned }).eq("id", d.id);
    if (error) return toast.show(error.message, "err");
    void load();
  }
  async function remove(d: DocumentRow) {
    const { error } = await supabase.from("documents").delete().eq("id", d.id);
    if (error) return toast.show(error.message, "err");
    if (d.file_path) await supabase.storage.from("receipts").remove([d.file_path]);
    toast.show("سند حذف شد");
    void load();
  }

  const shown = (docs ?? []).filter((d) => !onlyPinned || d.pinned);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>اسناد و رسیدها</h1>
          <div className="sub">عکس رسید، فاکتور یا یادداشت را اینجا نگه دارید</div>
        </div>
        <button type="button" className={`btn btn-sm ${onlyPinned ? "btn-primary" : "btn-soft"}`} onClick={() => setOnlyPinned((v) => !v)}>
          <Icon name="sparkle" />
          فقط سنجاق‌شده‌ها
        </button>
      </div>

      {error && <div className="note warn">{error}</div>}
      {docs === null && !error && <div className="empty">در حال بارگذاری...</div>}
      {docs && shown.length === 0 && !error && (
        <div className="card empty">
          <Icon name="file" />
          <p>سندی ثبت نشده است.</p>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
        {shown.map((d) => (
          <div key={d.id} className="card" style={{ padding: 10, position: "relative" }}>
            {d.pinned && (
              <span className="chip green" style={{ position: "absolute", top: 8, right: 8, zIndex: 1 }}>
                سنجاق
              </span>
            )}
            <Link to={`/documents/${d.id}`}>
              <div style={{ aspectRatio: "1", borderRadius: 10, overflow: "hidden", background: "var(--g-50)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {thumbs[d.id] ? (
                  <img src={thumbs[d.id]} alt={d.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <span style={{ color: "var(--g-600)", width: 32, height: 32 }}>
                    <Icon name="file" />
                  </span>
                )}
              </div>
              <div className="small" style={{ marginTop: 6, fontWeight: 600 }}>
                {d.title || "بدون عنوان"}
              </div>
            </Link>
            <div className="small muted">{fmtDate(d.taken_at)}</div>
            <div className="row" style={{ marginTop: 6, gap: 6 }}>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => togglePin(d)} aria-label="سنجاق">
                <Icon name="sparkle" />
              </button>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => remove(d)} aria-label="حذف">
                <Icon name="trash" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Link to="/documents/new" className="fab">
        <Icon name="plus" />
        ثبت سند
      </Link>
    </div>
  );
}
