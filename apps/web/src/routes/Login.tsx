import { useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../lib/AuthContext";

function faError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "ایمیل یا رمز عبور اشتباه است. اگر هنوز ثبت‌نام نکرده‌اید، «ساخت حساب جدید» را بزنید.";
  if (m.includes("email not confirmed")) return "ایمیل شما هنوز تأیید نشده است. صندوق ایمیل (و اسپم) را بررسی کنید.";
  if (m.includes("user already registered")) return "این ایمیل قبلاً ثبت شده است؛ وارد شوید.";
  if (m.includes("password should be at least")) return "رمز عبور باید حداقل ۶ کاراکتر باشد.";
  if (m.includes("failed to fetch") || m.includes("network")) return "اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.";
  if (m.includes("rate limit")) return "تعداد تلاش‌ها زیاد بود؛ چند دقیقه بعد دوباره امتحان کنید.";
  return message;
}

export default function Login() {
  const { session, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!authLoading && session) return <Navigate to="/" replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) setError(faError(error.message));
      } else {
        const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password, options: { data: { full_name: fullName.trim() } } });
        if (error) setError(faError(error.message));
        else if (!data.session) {
          setInfo("حساب ساخته شد. لینک تأیید به ایمیل شما ارسال شد؛ بعد از تأیید وارد شوید.");
          setMode("login");
        }
      }
    } catch (err) {
      setError(faError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">ب</div>
        <h1 style={{ textAlign: "center", marginBottom: 4 }}>{mode === "login" ? "ورود به بیشه" : "ساخت حساب جدید"}</h1>
        <p className="muted" style={{ textAlign: "center", marginBottom: 18 }}>
          حسابداری هوشمند، ساده و مینیمال
        </p>
        <form className="card" onSubmit={handleSubmit}>
          {mode === "signup" && (
            <label className="field">
              <span className="lab">نام و نام خانوادگی</span>
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </label>
          )}
          <label className="field">
            <span className="lab">ایمیل</span>
            <input className="input ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label className="field">
            <span className="lab">رمز عبور</span>
            <input
              className="input ltr"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "لطفاً صبر کنید..." : mode === "login" ? "ورود" : "ثبت‌نام"}
          </button>
          {error && <p className="msg-warn">{error}</p>}
          {info && <p className="note" style={{ marginTop: 10 }}>{info}</p>}
          <p style={{ textAlign: "center", margin: "14px 0 0" }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ background: "none", border: 0, color: "var(--g-600)", fontWeight: 600 }}
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError(null);
                setInfo(null);
              }}
            >
              {mode === "login" ? "ساخت حساب جدید" : "قبلاً ثبت‌نام کرده‌ام؛ ورود"}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
