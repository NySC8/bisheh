import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabaseClient";

export type UserRole = "user" | "accountant" | "admin" | "super_admin";

interface AuthState {
  session: Session | null;
  role: UserRole | null;
  loading: boolean; // تا وقتی نشست و نقش کاربر مشخص نشده true است
}

const AuthContext = createContext<AuthState>({ session: null, role: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [role, setRole] = useState<UserRole | null>(null);
  const [roleReady, setRoleReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setSessionReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user?.id ?? null;
  useEffect(() => {
    if (!uid) {
      setRole(null);
      setRoleReady(true);
      return;
    }
    setRoleReady(false);
    let cancelled = false;
    (async () => {
      // نقش از سمت سرور خوانده می‌شود (جدول profiles)؛ هرگز در کلاینت تعیین نمی‌شود
      const { data, error } = await supabase.from("profiles").select("role").eq("id", uid).maybeSingle();
      if (cancelled) return;
      if (error) {
        // eslint-disable-next-line no-console
        console.error("خطا در خواندن نقش کاربر:", error.message);
        setRole("user");
      } else if (data?.role) {
        setRole(data.role as UserRole);
      } else {
        // پروفایل وجود ندارد (مثلاً کاربر پیش از اجرای migration ساخته شده): خودکار می‌سازیم
        const { error: insErr } = await supabase.from("profiles").insert({ id: uid });
        if (insErr) {
          // eslint-disable-next-line no-console
          console.error("ساخت پروفایل ناموفق بود:", insErr.message);
        }
        setRole("user");
      }
      setRoleReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  return <AuthContext.Provider value={{ session, role, loading: !sessionReady || !roleReady }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
