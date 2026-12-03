import { NavLink } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";

// منوی ماژول‌ها؛ هر ماژول یک مسیر مستقل دارد (فایل‌های جدا، نه یک فایل غول‌پیکر)
export function Sidebar() {
  const { role } = useAuth();
  return (
    <nav className="card" style={{ width: 220, flexShrink: 0 }}>
      <NavLink to="/">داشبورد</NavLink>
      <NavLink to="/accounts">کدینگ حساب‌ها</NavLink>
      <NavLink to="/journal">اسناد حسابداری</NavLink>
      <NavLink to="/reports/trial-balance">تراز آزمایشی</NavLink>
      <NavLink to="/settings">تنظیمات</NavLink>
      {role === "super_admin" && <NavLink to="/admin">پنل مدیریت مرکزی</NavLink>}
    </nav>
  );
}
