import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabaseClient";

export type UserRole = "user" | "accountant" | "admin" | "super_admin";

interface AuthState {
  session: Session | null;
  role: UserRole | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, role: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setRole(null);
      return;
    }
    // نقش از سمت سرور خوانده می‌شود (جدول profiles)، هرگز در کلاینت تعیین یا کش حساس نمی‌شود
    let cancelled = false;
    (async () => {
      const uid = session.user.id;
      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", uid)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        // eslint-disable-next-line no-console
        console.error("خطا در خواندن نقش کاربر:", error.message);
        setRole("user");
        return;
      }
      if (data?.role) {
        setRole(data.role as UserRole);
        return;
      }
      // پروفایل وجود ندارد (مثلاً کاربر پیش از اجرای migration ساخته شده): خودکار می‌سازیم
      const { error: insErr } = await supabase
        .from("profiles")
        .insert({ id: uid, full_name: (session.user.user_metadata?.full_name as string) ?? null });
      if (insErr) {
        // eslint-disable-next-line no-console
        console.error("ساخت پروفایل ناموفق بود:", insErr.message);
      }
      if (!cancelled) setRole("user");
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  return (
    <AuthContext.Provider value={{ session, role, loading }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
