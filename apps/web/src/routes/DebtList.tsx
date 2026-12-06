import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { rialToDisplay, todayIso } from "@bisheh/core-accounting";
import { useCurrency } from "../lib/CurrencyContext";
import { fmtDate, fmtNum, fmtShort } from "../lib/format";
import { loadAllDebts, debtErrorHint, KIND_LABEL, type DebtView } from "../lib/debts";
import { Icon } from "../components/Icon";
import { ExportMenu } from "../components/ExportMenu";
import type { ReportTable } from "../lib/exporter";

function chip(v: DebtView): { text: string; cls: string } {
  if (v.totals.payableNowRial > 0) return { text: v.totals.lateCount > 0 ? "معوق" : "سررسید", cls: v.totals.lateCount > 0 ? "red" : "orange" };
  if (v.totals.paidCount === v.installments.length) return { text: "تسویه‌شده", cls: "green" };
  return { text: "منظم", cls: "green" };
}

export default function DebtList() {
  const { unit } = useCurrency();
  const [views, setViews] = useState<DebtView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asOf = useMemo(() => todayIso(), []);

  useEffect(() => {
    loadAllDebts(asOf).then((r) => {
      setViews(r.views);
      setError(r.error ? debtErrorHint(r.error) : null);
    });
  }, [asOf]);

  const receivable = (views ?? []).filter((v) => v.contract.kind === "RECEIVABLE").reduce((s, v) => s + v.totals.payableNowRial, 0);
  const payable = (views ?? []).filter((v) => v.contract.kind === "PAYABLE").reduce((s, v) => s + v.totals.payableNowRial, 0);

  function buildExport(): ReportTable {
    const d = (r: number) => rialToDisplay(Math.round(r), unit);
    const rows = (views ?? []).map((v) => [
      KIND_LABEL[v.contract.kind],
      v.contract.party_name,
      v.contract.subject ?? "",
      d(v.contract.principal_rial),
      d(v.totals.paidRial),
      d(v.totals.payableNowRial),
      chip(v).text,
    ]);
    return {
      fileName: "bisheh-debts-summary",
      title: "خلاصهٔ بدهی و طلب",
      subtitle: `وضعیت تا تاریخ ${fmtDate(asOf)}`,
      currencyLabel: unit === "TOMAN" ? "تومان" : "ریال",
      columns: [{ header: "نوع" }, { header: "طرف حساب" }, { header: "بابت" }, { header: "مبلغ کل", kind: "money" }, { header: "پرداختی", kind: "money" }, { header: "قابل مطالبه/پرداخت", kind: "money" }, { header: "وضعیت" }],
      rows,
    };
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>بدهی و طلب</h1>
          <div className="sub">وام، فروش اقساطی و هر بدهی دیگر — با زمان‌بندی دلخواه</div>
        </div>
        {views && views.length > 0 && <ExportMenu build={buildExport} />}
      </div>

      {error && <div className="note warn">{error}</div>}

      {views && views.length > 0 && (
        <div className="stat-grid" style={{ marginBottom: 14 }}>
          <div className="stat">
            <div className="k">طلب من از دیگران</div>
            <div className="v good num">{fmtShort(receivable, unit)}</div>
          </div>
          <div className="stat">
            <div className="k">بدهی من به دیگران</div>
            <div className="v bad num">{fmtShort(payable, unit)}</div>
          </div>
        </div>
      )}

      {views === null && !error && <div className="empty">در حال بارگذاری...</div>}
      {views && views.length === 0 && !error && (
        <div className="card empty">
          <Icon name="scale" />
          <p>هنوز بدهی یا طلبی ثبت نشده است.</p>
          <p className="small">وام، فروش اقساطی، قرض دادن یا گرفتن از کسی را اینجا ثبت کنید.</p>
        </div>
      )}

      {views?.map((v) => {
        const c = chip(v);
        return (
          <Link key={v.contract.id} to={`/debts/${v.contract.id}`} className="item">
            <div className="row-between">
              <div className="grow">
                <div className="title">
                  {v.contract.party_name}
                  <span className="muted" style={{ fontWeight: 400 }}> — {v.contract.subject || KIND_LABEL[v.contract.kind]}</span>
                </div>
                <div className="sub">
                  <span className={`chip ${v.contract.kind === "RECEIVABLE" ? "green" : "orange"}`} style={{ marginLeft: 6 }}>
                    {KIND_LABEL[v.contract.kind]}
                  </span>
                  مبلغ کل {fmtShort(v.contract.principal_rial, unit)}
                </div>
              </div>
              <span className={`chip ${c.cls}`}>{c.text}</span>
            </div>
            <div className="figures">
              <span>
                <span className="muted">پرداختی</span>
                <b className="num">{fmtShort(v.totals.paidRial, unit)}</b>
              </span>
              <span>
                <span className="muted">مانده</span>
                <b className="num" style={{ color: v.totals.payableNowRial > 0 ? "var(--bad)" : "var(--g-600)" }}>
                  {fmtShort(v.totals.payableNowRial, unit)}
                </b>
              </span>
              <span>
                <span className="muted">سررسید بعدی</span>
                <b>{fmtDate(v.totals.nextDueDate)}</b>
              </span>
            </div>
            <div className="small muted">
              {fmtNum(v.totals.paidCount)} از {fmtNum(v.installments.length)} قسط پرداخت‌شده
            </div>
          </Link>
        );
      })}

      <Link to="/debts/new" className="fab">
        <Icon name="plus" />
        بدهی/طلب جدید
      </Link>
    </div>
  );
}
