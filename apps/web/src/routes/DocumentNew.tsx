import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { todayIso } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { uploadReceiptImage, documentErrorHint } from "../lib/documents";
import { Field, JalaliDateField } from "../components/Fields";
import { Icon } from "../components/Icon";
import { useToast } from "../lib/toast";

export default function DocumentNew() {
  const nav = useNavigate();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [takenAt, setTakenAt] = useState(todayIso());
  const [pinned, setPinned] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function onPick(f: File | null) {
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function save() {
    setErr(null);
    if (!title.trim() && !note.trim() && !file) return setErr("حداقل عنوان، یادداشت یا عکس را وارد کنید");
    setBusy(true);
    try {
      let filePath: string | null = null;
      let mime: string | null = null;
      if (file) {
        const ext = (file.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
        const r = await uploadReceiptImage(file, ext);
        if (r.error) return setErr(documentErrorHint(r.error));
        filePath = r.path;
        mime = file.type;
      }
      const { error } = await supabase.from("documents").insert({
        title: title.trim(),
        note: note.trim() || null,
        taken_at: takenAt,
        file_path: filePath,
        file_mime: mime,
        pinned,
      });
      if (error) return setErr(documentErrorHint(error.message));
      toast.show("سند ثبت شد");
      nav("/documents", { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 520 }}>
      <button type="button" className="back" onClick={() => nav(-1)}>
        <Icon name="back" />
        بازگشت
      </button>
      <div className="page-head">
        <h1>ثبت سند</h1>
      </div>
      <div className="card">
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
        {preview ? (
          <div style={{ position: "relative", marginBottom: 12 }}>
            <img src={preview} alt="" style={{ width: "100%", borderRadius: 14, maxHeight: 320, objectFit: "cover" }} />
            <button type="button" className="icon-btn" style={{ position: "absolute", top: 8, left: 8, background: "rgba(255,255,255,.9)" }} onClick={() => onPick(null)} aria-label="حذف عکس">
              <Icon name="trash" />
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-soft btn-block" style={{ marginBottom: 12, height: 100, flexDirection: "column", gap: 4 }} onClick={() => fileRef.current?.click()}>
            <Icon name="file" />
            گرفتن عکس یا انتخاب از گالری
          </button>
        )}

        <Field label="عنوان">
          <input className="input" placeholder="مثلاً: فاکتور خرید لوازم" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <JalaliDateField label="تاریخ سند" value={takenAt} onChange={setTakenAt} />
        <Field label="یادداشت">
          <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <label className="row" style={{ marginBottom: 14, cursor: "pointer" }}>
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          <span>سنجاق شود (همیشه بالای لیست بماند)</span>
        </label>

        {err && <p className="msg-err">{err}</p>}
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={save}>
          {busy ? "در حال ذخیره..." : "ثبت سند"}
        </button>
      </div>
    </div>
  );
}
