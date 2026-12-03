import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../lib/AuthContext";

// دسترسی به پنل مدیریت فقط از طریق نقش واقعی کاربر در دیتابیس (جدول profiles، ستون role)
// تعیین می‌شود. این نقش توسط RLS و تابع امن set_user_role در سمت سرور کنترل می‌شود؛
// هیچ رمز یا کلید مخفی در کد فرانت‌اند وجود ندارد. مسیر /admin فقط یک مسیر عادی React
// است که محتوایش برای غیر super_admin اصلاً رندر نمی‌شود.
export function AdminGuard({ children }: { children: ReactNode }) {
  const { role, loading } = useAuth();

  if (loading) return <p>در حال بررسی دسترسی...</p>;
  if (role !== "super_admin") {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
