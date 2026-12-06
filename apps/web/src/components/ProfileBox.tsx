import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth, type UserRole } from "../lib/AuthContext";
import { formatJalaliLong } from "@bisheh/core-accounting";
import { useToast } from "../lib/toast";

const ROLE_LABEL: Record<UserRole, string> = { super_admin: "مدیر ارشد", admin: "مدیر", accountant: "حسابدار", user: "کاربر" };
const ROLE_CLS: Record<UserRole, string> = { super_admin: "red", admin: "orange", accountant: "green", user: "" };

interface Profile {
  full_name: string | null;
  created_at: string;
  phone: string | null;
}

function initials(name: string, email: string): string {
  const src = name.trim() || email;
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function ProfileBox({ email }: { email: string }) {
  const { session, role } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return;
    supabase
      .from("profiles")
      .select("full_name, created_at, phone")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setProfile(data as Profile);
          setName(data.full_name ?? "");
          setPhone(data.phone ?? "");
        }
      });
  }, [session?.user?.id]);

  async function save() {
    const uid = session?.user?.id;
    if (!uid) return;
    const { error } = await supabase.from("profiles").update({ full_name: name.trim() || null, phone: phone.trim() || null }).eq("id", uid);
    if (error) return toast.show(error.message, "err");
    setProfile((p) => (p ? { ...p, full_name: name.trim() || null, phone: phone.trim() || null } : p));
    setEditing(false);
    toast.show("پروفایل به‌روزرسانی شد");
  }

  const displayName = profile?.full_name || email;
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="row" style={{ gap: 14 }}>
        <div
          style={{
            width: 56, height: 56, borderRadius: 16, background: "linear-gradient(135deg, var(--g-700), var(--g-500))",
            color: "#fff", display: "grid", placeItems: "center", fontSize: 20, fontWeight: 700, flexShrink: 0,
          }}
        >
          {initials(displayName, email)}
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 8 }}>
            <b style={{ fontSize: 16 }}>{displayName}</b>
            {role && <span className={`chip ${ROLE_CLS[role]}`}>{ROLE_LABEL[role]}</span>}
          </div>
          <div className="small muted ltr" style={{ textAlign: "right", direction: "ltr" }}>
            {email}
          </div>
          {profile?.created_at && <div className="small muted">عضو از {formatJalaliLong(profile.created_at.slice(0, 10))}</div>}
        </div>
        <button type="button" className="icon-btn" onClick={() => setEditing((v) => !v)} aria-label="ویرایش پروفایل">
          ✎
        </button>
      </div>
      {editing && (
        <div className="stack" style={{ marginTop: 14 }}>
          <label className="field" style={{ marginBottom: 0 }}>
            <span className="lab">نام و نام خانوادگی</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field" style={{ marginBottom: 0 }}>
            <span className="lab">شماره تماس (اختیاری)</span>
            <input className="input ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            ذخیره
          </button>
        </div>
      )}
    </div>
  );
}
