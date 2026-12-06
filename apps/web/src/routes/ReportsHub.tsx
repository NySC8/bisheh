import { Link } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";

const ITEMS: { to: string; label: string; desc: string; icon: IconName }[] = [
  { to: "/reports/trial-balance", label: "تراز آزمایشی", desc: "خلاصهٔ مانده‌ی هر حساب — دارایی‌ها، بدهی‌ها، درآمد و هزینه", icon: "scale" },
  { to: "/accounts", label: "کدینگ حساب‌ها", desc: "فهرست کامل حساب‌های حسابداری و کد هرکدام", icon: "list" },
  { to: "/journal", label: "ثبت سند حسابداری", desc: "ثبت دستی سند دوطرفه (بدهکار/بستانکار)", icon: "file" },
];

export default function ReportsHub() {
  return (
    <div>
      <div className="page-head">
        <h1>گزارش‌ها و حسابداری</h1>
      </div>
      <div className="card menu-list">
        {ITEMS.map((it) => (
          <Link key={it.to} to={it.to}>
            <Icon name={it.icon} />
            <span>
              <div style={{ fontWeight: 700 }}>{it.label}</div>
              <div className="small muted" style={{ fontWeight: 400 }}>
                {it.desc}
              </div>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
