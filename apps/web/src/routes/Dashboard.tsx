import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { todayIso } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";
import { useUpdate } from "../lib/update-context";
import { loadAllRent, type RentView } from "../lib/rent";
import { fmtDate, fmtMoney, fmtNum, fmtShort, toFa } from "../lib/format";
import { Icon } from "../components/Icon";
import { UpdateDialog } from "../components/UpdateDialog";

export default function Dashboard() {
  const { unit } = useCurrency();
  const { info } = useUpdate();
  const [showUpdate, setShowUpdate] = useState(false);
  const [views, setViews] = useState<RentView[]>([]);
  const [totals, setTotals] = useState<{ assets: number; revenue: number } | null>(null);
  const asOf = useMemo(() => todayIso(), []);

  useEffect(() => {
    loadAllRent(asOf).then((r) => setViews(r.views));
    supabase
      .from("trial_balance")
      .select("type, debit_total_rial, credit_total_rial")
      .then(({ data }) => {
        if (!data) return;
        const assets = data.filter((r) => r.type === "ASSET").reduce((s, r) => s + (r.debit_total_rial - r.credit_total_rial), 0);
        const revenue = data.filter((r) => r.type === "REVENUE").reduce((s, r) => s + (r.credit_total_rial - r.debit_total_rial), 0);
        setTotals({ assets, revenue });
      });
  }, [asOf]);

  const payable = views.reduce((s, v) => s + v.totals.payableNowRial, 0);
  const late = views.filter((v) => v.totals.lateCount > 0);
  const deposits = views.reduce((s, v) => s + Number(v.contract.deposit_rial), 0);
  const upcoming = views
    .filter((v) => v.totals.nextDueDate)
    .sort((a, b) => (a.totals.nextDueDate! < b.totals.nextDueDate! ? -1 : 1))
    .slice(0, 3);
  const attention = [...views].filter((v) => v.totals.payableNowRial > 0).sort((a, b) => b.totals.payableNowRial - a.totals.payableNowRial).slice(0, 4);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>داشبورد</h1>
          <div className="sub">امروز {fmtDate(asOf)}</div>
        </div>
        <Link to="/rent/new" className="btn btn-primary btn-sm">
          <Icon name="plus" />
          قرارداد جدید
        </Link>
      </div>

      {info && (
        <div className="banner">
          <Icon name="refresh" />
          <div className="grow">
            <b>نسخهٔ {toFa(info.version)} آماده است</b>
            <div className="small muted">بدون پاک شدن اطلاعات نصب می‌شود.</div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowUpdate(true)}>
            بروزرسانی
          </button>
        </div>
      )}

      <div className={`hero ${payable > 0 ? "warn" : "ok"}`}>
        <div className="label">مطالبات قابل دریافت تا امروز (اجاره‌های عقب‌افتاده + جریمه)</div>
        <div className="big num">{fmtMoney(payable, unit)}</div>
        <div className="meta">
          <span>
            قراردادها<b>{fmtNum(views.length)}</b>
          </span>
          <span>
            معوق<b>{fmtNum(late.length)}</b>
          </span>
          <span>
            مجموع رهن<b>{fmtShort(deposits, unit)}</b>
          </span>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="k">مجموع دارایی‌ها (دفتر کل)</div>
          <div className="v num">{totals ? fmtShort(totals.assets, unit) : "…"}</div>
        </div>
        <div className="stat">
          <div className="k">مجموع درآمد (دفتر کل)</div>
          <div className="v good num">{totals ? fmtShort(totals.revenue, unit) : "…"}</div>
        </div>
      </div>

      {attention.length > 0 && (
        <div className="card">
          <h2 style={{ marginBottom: 6 }}>نیازمند پیگیری</h2>
          {attention.map((v) => (
            <Link key={v.contract.id} to={`/rent/${v.contract.id}`} className="row-between" style={{ padding: "10px 0", borderTop: "1px solid var(--line)", color: "inherit" }}>
              <div>
                <b>{v.contract.party_name}</b>
                <div className="small muted">
                  {v.contract.property_title || "—"} · از {fmtDate(v.totals.oldestUnpaidDate)}
                </div>
              </div>
              <b className="num" style={{ color: "var(--bad)" }}>
                {fmtShort(v.totals.payableNowRial, unit)}
              </b>
            </Link>
          ))}
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="card">
          <h2 style={{ marginBottom: 6 }}>سررسیدهای نزدیک</h2>
          {upcoming.map((v) => (
            <Link key={v.contract.id} to={`/rent/${v.contract.id}`} className="row-between" style={{ padding: "10px 0", borderTop: "1px solid var(--line)", color: "inherit" }}>
              <div>
                <b>{v.contract.party_name}</b>
                <div className="small muted">{fmtDate(v.totals.nextDueDate)}</div>
              </div>
              <span className="num">{fmtShort(v.totals.nextDueRial, unit)}</span>
            </Link>
          ))}
        </div>
      )}

      {views.length === 0 && (
        <div className="card empty">
          <Icon name="building" />
          <p>هنوز قراردادی ندارید. اولین قرارداد رهن و اجاره را با یک جمله ثبت کنید.</p>
          <Link to="/rent/new" className="btn btn-soft" style={{ marginTop: 6 }}>
            شروع
          </Link>
        </div>
      )}

      {showUpdate && info && <UpdateDialog info={info} onClose={() => setShowUpdate(false)} />}
    </div>
  );
}
