import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../lib/AuthContext";
import { isSecretUnlocked } from "../../components/SecretAdminGate";

// پنل مدیریت مرکزی از منو پنهان است و فقط با در پشتی (۵ ضربه + رمز) یا نقش واقعی در دیتابیس باز می‌شود.
// حتی اگر این گیت رد شود، عملیات واقعی مدیریتی همچنان توسط RLS و نقش واقعی سمت سرور کنترل می‌شود.
export function AdminGuard({ children }: { children: ReactNode }) {
  const { role, loading } = useAuth();
  const [secret, setSecret] = useState<boolean | null>(null);
  useEffect(() => {
    void isSecretUnlocked().then(setSecret);
  }, []);
  if (loading || secret === null) return <div className="empty">در حال بررسی دسترسی...</div>;
  if (role !== "super_admin" && !secret) return <Navigate to="/" replace />;
  return <>{children}</>;
}
