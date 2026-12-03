import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";

// پنل مدیریت مرکزی: ارسال اعلان سراسری فقط از طریق تابع امن سمت سرور
// send_broadcast_notification که خودش نقش کاربر را بررسی می‌کند (دفاع دوگانه با RLS).
export default function AdminPanel() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  async function sendNotification() {
    setStatus(null);
    const { error } = await supabase.rpc("send_broadcast_notification", {
      p_title: title,
      p_body: body,
      p_target_user_id: null,
    });
    setStatus(error ? `خطا: ${error.message}` : "اعلان با موفقیت ارسال شد");
    if (!error) {
      setTitle("");
      setBody("");
    }
  }

  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h2>پنل مدیریت مرکزی</h2>
      <h3>ارسال اعلان سراسری</h3>
      <input
        placeholder="عنوان اعلان"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        style={{ width: "100%", marginBottom: 8 }}
      />
      <textarea
        placeholder="متن اعلان"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        style={{ width: "100%", marginBottom: 8 }}
      />
      <button className="btn-primary" onClick={sendNotification} disabled={!title}>
        ارسال برای همه کاربران
      </button>
      {status && <p>{status}</p>}
    </div>
  );
}
