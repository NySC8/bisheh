import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { documentErrorHint, receiptUrl, type DocumentRow } from "../lib/documents";
import { fmtDate } from "../lib/format";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { useToast } from "../lib/toast";

export default function DocumentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [doc, setDoc] = useState<DocumentRow | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("documents")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data) return setError(error ? documentErrorHint(error.message) : "پیدا نشد");
        setDoc(data as DocumentRow);
        if (data.file_path) void receiptUrl(data.file_path).then(setUrl);
      });
  }, [id]);

  async function togglePin() {
    if (!doc) return;
    const { error } = await supabase.from("documents").update({ pinned: !doc.pinned }).eq("id", doc.id);
    if (error) return toast.show(error.message, "err");
    setDoc({ ...doc, pinned: !doc.pinned });
  }
  async function remove() {
    if (!doc) return;
    const { error } = await supabase.from("documents").delete().eq("id", doc.id);
    if (error) return toast.show(error.message, "err");
    if (doc.file_path) await supabase.storage.from("receipts").remove([doc.file_path]);
    toast.show("حذف شد");
    nav("/documents", { replace: true });
  }

  if (error) return <div className="note warn">{error}</div>;
  if (!doc) return <div className="empty">در حال بارگذاری...</div>;

  return (
    <div style={{ maxWidth: 520 }}>
      <button type="button" className="back" onClick={() => nav("/documents")}>
        <Icon name="back" />
        اسناد
      </button>
      <div className="page-head">
        <h1>{doc.title || "بدون عنوان"}</h1>
        <div className="row">
          <button type="button" className={`icon-btn ${doc.pinned ? "btn-primary" : ""}`} onClick={togglePin} aria-label="سنجاق">
            <Icon name="sparkle" />
          </button>
          <button type="button" className="icon-btn" onClick={() => setConfirmDel(true)} aria-label="حذف">
            <Icon name="trash" />
          </button>
        </div>
      </div>
      <div className="card">
        {url && <img src={url} alt="" style={{ width: "100%", borderRadius: 14, marginBottom: 12 }} />}
        <p className="small muted">{fmtDate(doc.taken_at)}</p>
        {doc.note && <p style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{doc.note}</p>}
      </div>
      {confirmDel && (
        <Sheet title="حذف این سند؟" onClose={() => setConfirmDel(false)}>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-danger grow" onClick={remove}>
              بله، حذف شود
            </button>
            <button type="button" className="btn grow" onClick={() => setConfirmDel(false)}>
              انصراف
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
