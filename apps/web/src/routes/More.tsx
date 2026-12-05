import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { APP_VERSION } from "../lib/platform";
import { clearLock, DEFAULT_LOCK } from "../lib/lock";
import { toFa } from "../lib/format";
import { Icon } from "../components/Icon";
import { useLock } from "../components/LockGate";

export default function More() {
  const { role, session } = useAuth();
  const { setConfig } = useLock();
  const nav = useNavigate();
  async function logout() {
    await clearLock();
    setConfig({ ...DEFAULT_LOCK });
    await supabase.auth.signOut();
    nav("/login", { replace: true });
  }
  return (
    <div>
      <div className="page-head">
        <div>
          <h1>بیشتر</h1>
          <div className="sub ltr" style={{ textAlign: "right" }}>
            {session?.user.email}
          </div>
        </div>
      </div>
      <div className="card menu-list">
        <Link to="/accounts">
          <Icon name="list" />
          کدینگ حساب‌ها
        </Link>
        <Link to="/settings">
          <Icon name="settings" />
          تنظیمات، قفل و بروزرسانی
        </Link>
        {role === "super_admin" && (
          <Link to="/admin">
            <Icon name="admin" />
            پنل مدیریت مرکزی
          </Link>
        )}
        <button type="button" className="menu-item" onClick={logout}>
          <Icon name="logout" />
          خروج از حساب
        </button>
      </div>
      <p className="small muted" style={{ textAlign: "center", marginTop: 14 }}>
        بیشه · نسخه {toFa(APP_VERSION)}
      </p>
    </div>
  );
}
