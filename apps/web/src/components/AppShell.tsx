import { NavLink, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { APP_VERSION } from "../lib/platform";
import { clearLock } from "../lib/lock";
import { Icon, type IconName } from "./Icon";
import { useLock } from "./LockGate";
import { DEFAULT_LOCK } from "../lib/lock";

const MAIN: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "خانه", icon: "home", end: true },
  { to: "/rent", label: "رهن و اجاره", icon: "building" },
  { to: "/journal", label: "اسناد", icon: "file" },
  { to: "/reports/trial-balance", label: "تراز", icon: "scale" },
  { to: "/more", label: "بیشتر", icon: "menu" },
];
const SIDE_EXTRA: { to: string; label: string; icon: IconName }[] = [
  { to: "/accounts", label: "کدینگ حساب‌ها", icon: "list" },
  { to: "/settings", label: "تنظیمات", icon: "settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { role } = useAuth();
  const { setConfig } = useLock();
  const nav = useNavigate();

  async function logout() {
    await clearLock();
    setConfig({ ...DEFAULT_LOCK });
    await supabase.auth.signOut();
    nav("/login", { replace: true });
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <i>ب</i>
          بیشه
        </div>
        {MAIN.filter((m) => m.to !== "/more").map((m) => (
          <NavLink key={m.to} to={m.to} end={m.end}>
            <Icon name={m.icon} />
            {m.label}
          </NavLink>
        ))}
        {SIDE_EXTRA.map((m) => (
          <NavLink key={m.to} to={m.to}>
            <Icon name={m.icon} />
            {m.label}
          </NavLink>
        ))}
        {role === "super_admin" && (
          <NavLink to="/admin">
            <Icon name="admin" />
            پنل مدیریت مرکزی
          </NavLink>
        )}
        <div className="spacer" />
        <button type="button" className="navlink" onClick={logout}>
          <Icon name="logout" />
          خروج
        </button>
        <div className="ver">نسخه {APP_VERSION}</div>
      </aside>
      <main className="main">{children}</main>
      <nav className="bottom-nav">
        {MAIN.map((m) => (
          <NavLink key={m.to} to={m.to} end={m.end}>
            <Icon name={m.icon} />
            {m.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
