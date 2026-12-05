import { useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../lib/AuthContext";

// پیام‌های خطای Supabase را به فارسی و قابل‌فهم تبدیل می‌کند
function faError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "ایمیل یا رمز عبور اشتباه است. اگر هنوز ثبت‌نام نکرده‌اید، «ساخت حساب جدید» را بزنید.";
  if (m.includes("email not confirmed"))
    return "ایمیل شما هنوز تأیید نشده است. صندوق ایمیل (و اسپم) را بررسی کنید.";
  if (m.includes("user already registered"))
    return "این ایمیل قبلاً ثبت شده است؛ وارد شوید.";
  if (m.includes("password should be at least"))
    return "رمز عبور باید حداقل ۶ کاراکتر باشد.";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.";
  if (m.includes("rate limit"))
    return "تعداد تلاش‌ها زیاد بود؛ چند دقیقه بعد دوباره امتحان کنید.";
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

  // پس از ورود موفق، کاربر به داشبورد منتقل می‌شود (قبلاً همین‌جا می‌ماند و «هیچ چیز نمی‌آمد»)
  if (!authLoading && session) return <Navigate to="/" replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) setError(faError(error.message));
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error) {
          setError(faError(error.message));
        } else if (!data.session) {
          // تأیید ایمیل در Supabase روشن است
          setInfo("حساب ساخته شد. لینک تأیید به ایمیل شما ارسال شد؛ بعد از تأیید وارد شوید.");
          setMode("login");
        }
        // اگر data.session وجود داشته باشد، کاربر خودکار وارد شده و Navigate بالا اجرا می‌شود
      }
    } catch (err) {
      setError(faError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 360, margin: "80px auto" }}>
      <h1>{mode === "login" ? "ورود به بیشه" : "ساخت حساب جدید"}</h1>
      <form onSubmit={handleSubmit}>
        {mode === "signup" && (
          <input
            type="text"
            placeholder="نام و نام خانوادگی"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            style={{ width: "100%", marginBottom: 8 }}
          />
        )}
        <input
          type="email"
          placeholder="ایمیل"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          style={{ width: "100%", marginBottom: 8 }}
        />
        <input
          type="password"
          placeholder="رمز عبور"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <button type="submit" className="btn-primary" style={{ width: "100%" }} disabled={busy}>
          {busy ? "لطفاً صبر کنید..." : mode === "login" ? "ورود" : "ثبت‌نام"}
        </button>
        {error && <p className="warning">{error}</p>}
        {info && <p>{info}</p>}
      </form>
      <p style={{ textAlign: "center" }}>
        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
            setInfo(null);
          }}
          style={{ background: "none", border: "none", color: "var(--color-primary)", textDecoration: "underline" }}
        >
          {mode === "login" ? "ساخت حساب جدید" : "قبلاً ثبت‌نام کرده‌ام؛ ورود"}
        </button>
      </p>
    </div>
  );
}
