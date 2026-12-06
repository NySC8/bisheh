import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { APP_VERSION } from "../lib/platform";
import { clearLock, DEFAULT_LOCK } from "../lib/lock";
import { toFa } from "../lib/format";
import { Icon } from "../components/Icon";
import { useLock } from "../components/LockGate";
import { SecretTapZone } from "../components/SecretAdminGate";
import { ProfileBox } from "../components/ProfileBox";

export default function More() {
  const { session } = useAuth();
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
        <h1>بیشتر</h1>
      </div>
      <ProfileBox email={session?.user.email ?? ""} />
      <div className="card menu-list">
        <Link to="/contracts">
          <Icon name="building" />
          رهن، اجاره، بدهی و طلب
        </Link>
        <Link to="/documents">
          <Icon name="file" />
          اسناد و رسیدها
        </Link>
        <Link to="/reports">
          <Icon name="scale" />
          گزارش‌ها و حسابداری
        </Link>
        <Link to="/settings">
          <Icon name="settings" />
          تنظیمات، ظاهر، قفل و بروزرسانی
        </Link>
        <button type="button" className="menu-item" onClick={logout}>
          <Icon name="logout" />
          خروج از حساب
        </button>
      </div>
      <SecretTapZone>
        <p className="small muted" style={{ textAlign: "center", marginTop: 14 }}>
          بیشه · نسخه {toFa(APP_VERSION)}
        </p>
      </SecretTapZone>
    </div>
  );
}
