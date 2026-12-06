import { NavLink, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { supabase } from "../lib/supabaseClient";
import { APP_VERSION } from "../lib/platform";
import { clearLock, DEFAULT_LOCK } from "../lib/lock";
import { Icon, type IconName } from "./Icon";
import { useLock } from "./LockGate";
import { SecretTapZone } from "./SecretAdminGate";

const MAIN: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "خانه", icon: "home", end: true },
  { to: "/contracts", label: "قراردادها", icon: "building" },
  { to: "/documents", label: "اسناد", icon: "file" },
  { to: "/reports", label: "گزارش‌ها", icon: "scale" },
  { to: "/more", label: "بیشتر", icon: "menu" },
];

export function AppShell({ children }: { children: ReactNode }) {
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
        <SecretTapZone>
          <div className="brand">
            <i>ب</i>
            بیشه
          </div>
        </SecretTapZone>
        {MAIN.filter((m) => m.to !== "/more").map((m) => (
          <NavLink key={m.to} to={m.to} end={m.end}>
            <Icon name={m.icon} />
            {m.label}
          </NavLink>
        ))}
        <NavLink to="/settings">
          <Icon name="settings" />
          تنظیمات
        </NavLink>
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
          <NavLink key={m.to} to={m.to} end={m.end} className={({ isActive }) => (isActive ? "active" : "")}>
            <span className="nav-pill">
              <Icon name={m.icon} />
            </span>
            {m.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
