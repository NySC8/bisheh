import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";

// ارسال اعلان سراسری فقط از طریق تابع امن سمت سرور send_broadcast_notification (نقش را خودش بررسی می‌کند).
export default function AdminPanel() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  async function sendNotification() {
    setStatus(null);
    const { error } = await supabase.rpc("send_broadcast_notification", { p_title: title, p_body: body, p_target_user_id: null });
    setStatus(error ? `خطا: ${error.message}` : "اعلان با موفقیت ارسال شد");
    if (!error) {
      setTitle("");
      setBody("");
    }
  }

  return (
    <div style={{ maxWidth: 520 }}>
      <div className="page-head">
        <h1>پنل مدیریت مرکزی</h1>
      </div>
      <div className="card">
        <h3 style={{ marginBottom: 10 }}>ارسال اعلان سراسری</h3>
        <label className="field">
          <span className="lab">عنوان اعلان</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          <span className="lab">متن اعلان</span>
          <textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <button className="btn btn-primary" onClick={sendNotification} disabled={!title}>
          ارسال برای همه کاربران
        </button>
        {status && <p className="msg-warn">{status}</p>}
      </div>
    </div>
  );
}
