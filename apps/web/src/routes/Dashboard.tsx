import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { todayIso } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";
import { useUpdate } from "../lib/update-context";
import { loadAllRent, type RentView } from "../lib/rent";
import { loadAllDebts, type DebtView } from "../lib/debts";
import { fmtDate, fmtMoney, fmtNum, fmtShort, toFa } from "../lib/format";
import { Icon } from "../components/Icon";
import { UpdateDialog } from "../components/UpdateDialog";

type Item = { id: string; to: string; title: string; sub: string; payable: number; nextDue: string | null };

export default function Dashboard() {
  const { unit } = useCurrency();
  const { info } = useUpdate();
  const [showUpdate, setShowUpdate] = useState(false);
  const [rentViews, setRentViews] = useState<RentView[]>([]);
  const [debtViews, setDebtViews] = useState<DebtView[]>([]);
  const [totals, setTotals] = useState<{ assets: number; revenue: number } | null>(null);
  const asOf = useMemo(() => todayIso(), []);

  useEffect(() => {
    loadAllRent(asOf).then((r) => setRentViews(r.views));
    loadAllDebts(asOf).then((r) => setDebtViews(r.views));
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

  const items: Item[] = [
    ...rentViews.map((v) => ({ id: "r" + v.contract.id, to: `/rent/${v.contract.id}`, title: v.contract.party_name, sub: v.contract.property_title || "رهن و اجاره", payable: v.totals.payableNowRial, nextDue: v.totals.nextDueDate })),
    ...debtViews.map((v) => ({ id: "d" + v.contract.id, to: `/debts/${v.contract.id}`, title: v.contract.party_name, sub: v.contract.subject || (v.contract.kind === "RECEIVABLE" ? "طلب" : "بدهی"), payable: v.totals.payableNowRial, nextDue: v.totals.nextDueDate })),
  ];
  const payable = items.reduce((s, v) => s + v.payable, 0);
  const lateCount = rentViews.filter((v) => v.totals.lateCount > 0).length + debtViews.filter((v) => v.totals.lateCount > 0).length;
  const upcoming = items.filter((v) => v.nextDue).sort((a, b) => (a.nextDue! < b.nextDue! ? -1 : 1)).slice(0, 3);
  const attention = items.filter((v) => v.payable > 0).sort((a, b) => b.payable - a.payable).slice(0, 4);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>داشبورد</h1>
          <div className="sub">امروز {fmtDate(asOf)}</div>
        </div>
        <Link to="/contracts" className="btn btn-primary btn-sm">
          <Icon name="plus" />
          مورد جدید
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
        <div className="label">مطالبات و بدهی‌های قابل پیگیری تا امروز</div>
        <div className="big num">{fmtMoney(payable, unit)}</div>
        <div className="meta">
          <span>
            قراردادها<b>{fmtNum(items.length)}</b>
          </span>
          <span>
            معوق<b>{fmtNum(lateCount)}</b>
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
            <Link key={v.id} to={v.to} className="row-between" style={{ padding: "10px 0", borderTop: "1px solid var(--line)", color: "inherit" }}>
              <div>
                <b>{v.title}</b>
                <div className="small muted">{v.sub}</div>
              </div>
              <b className="num" style={{ color: "var(--bad)" }}>
                {fmtShort(v.payable, unit)}
              </b>
            </Link>
          ))}
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="card">
          <h2 style={{ marginBottom: 6 }}>سررسیدهای نزدیک</h2>
          {upcoming.map((v) => (
            <Link key={v.id} to={v.to} className="row-between" style={{ padding: "10px 0", borderTop: "1px solid var(--line)", color: "inherit" }}>
              <div>
                <b>{v.title}</b>
                <div className="small muted">{fmtDate(v.nextDue)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {items.length === 0 && (
        <div className="card empty">
          <Icon name="building" />
          <p>هنوز موردی ثبت نشده. اولین قرارداد رهن یا بدهی را با یک جمله ثبت کنید.</p>
          <Link to="/contracts" className="btn btn-soft" style={{ marginTop: 6 }}>
            شروع
          </Link>
        </div>
      )}

      {showUpdate && info && <UpdateDialog info={info} onClose={() => setShowUpdate(false)} />}
    </div>
  );
}
