import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatJalali, rialToDisplay, todayIso } from "@bisheh/core-accounting";
import { useCurrency } from "../lib/CurrencyContext";
import { fmtDate, fmtMoney, fmtNum, fmtShort, toFa } from "../lib/format";
import { loadAllRent, rentErrorHint, type RentView } from "../lib/rent";
import { Icon } from "../components/Icon";
import { ExportMenu } from "../components/ExportMenu";
import type { ReportTable } from "../lib/exporter";

export function statusChip(v: RentView): { text: string; cls: string } {
  const t = v.totals;
  if (t.payableNowRial > 0) return { text: t.lateCount > 0 ? "معوق" : "سررسید", cls: t.lateCount > 0 ? "red" : "orange" };
  if (t.paidCount === v.contract.months) return { text: "تسویه‌شده", cls: "green" };
  return { text: "منظم", cls: "green" };
}

export default function RentList() {
  const { unit } = useCurrency();
  const [views, setViews] = useState<RentView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asOf = useMemo(() => todayIso(), []);

  useEffect(() => {
    loadAllRent(asOf).then((r) => {
      setViews(r.views);
      setError(r.error ? rentErrorHint(r.error) : null);
    });
  }, [asOf]);

  const totalPayable = (views ?? []).reduce((s, v) => s + v.totals.payableNowRial, 0);

  function buildExport(): ReportTable {
    const d = (r: number) => rialToDisplay(Math.round(r), unit);
    const rows = (views ?? []).map((v) => [
      v.contract.party_name,
      v.contract.property_title ?? "",
      d(v.contract.deposit_rial),
      d(v.contract.monthly_rial),
      d(v.totals.paidRial),
      d(v.totals.shortfallRial),
      d(v.totals.penaltyRial),
      d(v.totals.payableNowRial),
      statusChip(v).text,
    ]);
    const sum = (i: number) => rows.reduce((s, r) => s + (r[i] as number), 0);
    return {
      fileName: "bisheh-rent-summary",
      title: "خلاصهٔ قراردادهای رهن و اجاره",
      subtitle: `وضعیت تا تاریخ ${formatJalali(asOf)}`,
      meta: [
        ["تعداد قرارداد", String(rows.length)],
        ["مجموع قابل مطالبه", fmtMoney(totalPayable, unit)],
      ],
      currencyLabel: unit === "TOMAN" ? "تومان" : "ریال",
      columns: [
        { header: "طرف حساب" },
        { header: "ملک" },
        { header: "رهن", kind: "money" },
        { header: "اجاره ماهانه", kind: "money" },
        { header: "پرداختی", kind: "money" },
        { header: "کسری", kind: "money" },
        { header: "جریمه", kind: "money" },
        { header: "قابل مطالبه", kind: "money" },
        { header: "وضعیت" },
      ],
      rows,
      totals: ["جمع", "", sum(2), sum(3), sum(4), sum(5), sum(6), sum(7), ""],
    };
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>رهن و اجاره</h1>
          <div className="sub">محاسبهٔ خودکار اقساط، کسری و جریمهٔ دیرکرد</div>
        </div>
        {views && views.length > 0 && <ExportMenu build={buildExport} />}
      </div>

      {error && <div className="note warn">{error}</div>}

      {views && views.length > 0 && (
        <div className={`hero ${totalPayable > 0 ? "warn" : "ok"}`} style={{ marginBottom: 14 }}>
          <div className="label">مجموع قابل مطالبه تا امروز</div>
          <div className="big num">{fmtMoney(totalPayable, unit)}</div>
          <div className="meta">
            <span>
              قراردادها<b>{fmtNum(views.length)}</b>
            </span>
            <span>
              معوق<b>{fmtNum(views.filter((v) => v.totals.lateCount > 0).length)}</b>
            </span>
          </div>
        </div>
      )}

      {views === null && !error && <div className="empty">در حال بارگذاری...</div>}
      {views && views.length === 0 && !error && (
        <div className="card empty">
          <Icon name="building" />
          <p>هنوز قراردادی ثبت نشده است.</p>
          <p className="small">مثلاً بنویسید: «احمد مغازه رو رهن کرده، ۳۰۰ رهن، ۱ ساله، ماهیانه ۷» و بیشه خودش فرم را پر می‌کند.</p>
        </div>
      )}

      {views?.map((v) => {
        const chip = statusChip(v);
        const ratio = v.totals.dueSoFarRial > 0 ? Math.min(100, Math.round((Math.min(v.totals.paidRial, v.totals.dueSoFarRial) / v.totals.dueSoFarRial) * 100)) : 100;
        return (
          <Link key={v.contract.id} to={`/rent/${v.contract.id}`} className="item">
            <div className="row-between">
              <div className="grow">
                <div className="title">
                  {v.contract.party_name}
                  {v.contract.property_title ? <span className="muted" style={{ fontWeight: 400 }}> — {v.contract.property_title}</span> : null}
                </div>
                <div className="sub">
                  اجاره ماهانه {fmtShort(v.contract.monthly_rial, unit)} · رهن {fmtShort(v.contract.deposit_rial, unit)}
                </div>
              </div>
              <span className={`chip ${chip.cls}`}>{chip.text}</span>
            </div>
            <div className="figures">
              <span>
                <span className="muted">پرداختی</span>
                <b className="num">{fmtShort(v.totals.paidRial, unit)}</b>
              </span>
              <span>
                <span className="muted">قابل مطالبه</span>
                <b className="num" style={{ color: v.totals.payableNowRial > 0 ? "var(--bad)" : "var(--g-600)" }}>
                  {fmtShort(v.totals.payableNowRial, unit)}
                </b>
              </span>
              <span>
                <span className="muted">سررسید بعدی</span>
                <b>{fmtDate(v.totals.nextDueDate)}</b>
              </span>
            </div>
            <div className="progress">
              <i style={{ width: `${ratio}%` }} />
            </div>
            <div className="small muted" style={{ marginTop: 4 }}>
              {toFa(v.totals.paidCount)} از {toFa(v.contract.months)} قسط پرداخت‌شده
            </div>
          </Link>
        );
      })}

      <Link to="/rent/new" className="fab">
        <Icon name="plus" />
        قرارداد جدید
      </Link>
    </div>
  );
}
