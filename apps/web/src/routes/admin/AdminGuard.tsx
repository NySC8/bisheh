import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../lib/AuthContext";

// دسترسی به پنل مدیریت فقط با نقش واقعی کاربر در دیتابیس (profiles.role) و کنترل RLS سمت سرور.
export function AdminGuard({ children }: { children: ReactNode }) {
  const { role, loading } = useAuth();
  if (loading) return <div className="empty">در حال بررسی دسترسی...</div>;
  if (role !== "super_admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}
