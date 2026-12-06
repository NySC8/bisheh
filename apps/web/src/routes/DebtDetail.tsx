import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { rialToDisplay, todayIso, type DebtStatus } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";
import { buildDebtView, debtErrorHint, KIND_LABEL, type DebtContract, type DebtPayment, type DebtView } from "../lib/debts";
import { AMOUNT_UNITS, type AmountUnitKey } from "../lib/rent";
import { fmtDate, fmtMoney, fmtNum, fmtShort, parseNumber, toFa } from "../lib/format";
import type { ReportTable } from "../lib/exporter";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { Field, JalaliDateField, NumberField } from "../components/Fields";
import { ExportMenu } from "../components/ExportMenu";
import { useToast } from "../lib/toast";

const STATUS: Record<DebtStatus, { text: string; cls: string }> = {
  PAID: { text: "پرداخت‌شده", cls: "green" },
  UPCOMING: { text: "آینده", cls: "" },
  DUE: { text: "سررسید", cls: "orange" },
  PARTIAL: { text: "ناقص", cls: "orange" },
  LATE: { text: "معوق", cls: "red" },
  PARTIAL_LATE: { text: "ناقص و معوق", cls: "red" },
};

export default function DebtDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { unit } = useCurrency();
  const [contract, setContract] = useState<DebtContract | null>(null);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [asOf, setAsOf] = useState(todayIso());
  const [paySheet, setPaySheet] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [c, p] = await Promise.all([
      supabase.from("debt_contracts").select("*").eq("id", id).maybeSingle(),
      supabase.from("debt_payments").select("*").eq("debt_id", id).order("paid_at", { ascending: true }),
    ]);
    if (c.error || p.error) return setError(debtErrorHint((c.error ?? p.error)!.message));
    if (!c.data) return setError("پیدا نشد");
    setContract(c.data as DebtContract);
    setPayments((p.data ?? []) as DebtPayment[]);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  const view: DebtView | null = useMemo(() => (contract ? buildDebtView(contract, payments, asOf) : null), [contract, payments, asOf]);

  async function delPayment(pid: string) {
    const { error: e } = await supabase.from("debt_payments").delete().eq("id", pid);
    if (e) return toast.show(e.message, "err");
    toast.show("حذف شد");
    void load();
  }
  async function delContract() {
    const { error: e } = await supabase.from("debt_contracts").delete().eq("id", id!);
    if (e) return toast.show(e.message, "err");
    toast.show("حذف شد");
    nav("/debts", { replace: true });
  }

  if (error) return <div className="note warn">{error}</div>;
  if (!view || !contract) return <div className="empty">در حال بارگذاری...</div>;
  const t = view.totals;
  const owed = t.payableNowRial > 0;
  const verb = contract.kind === "RECEIVABLE" ? "طلب" : "بدهی";

  function buildExport(): ReportTable {
    const d = (r: number) => rialToDisplay(Math.round(r), unit);
    const rows = view!.installments.map((x) => [x.index, fmtDate(x.dueDate), d(x.amountRial), d(x.paidRial), d(x.remainingRial), x.lateDays, d(x.penaltyRial), STATUS[x.status].text]);
    return {
      fileName: `bisheh-debt-${contract!.party_name}`,
      title: `${KIND_LABEL[contract!.kind]} — ${contract!.party_name}`,
      subtitle: `محاسبه تا تاریخ ${fmtDate(asOf)}`,
      currencyLabel: unit === "TOMAN" ? "تومان" : "ریال",
      meta: [
        ["مبلغ کل", fmtMoney(contract!.principal_rial, unit)],
        ["شروع / پایان", `${fmtDate(contract!.start_date)} تا ${fmtDate(t.endDate)}`],
        ["جمع پرداختی", fmtMoney(t.paidRial, unit)],
        [owed ? "مانده قابل مطالبه" : "وضعیت", owed ? fmtMoney(t.payableNowRial, unit) : "تسویه"],
      ],
      columns: [{ header: "قسط", kind: "number" }, { header: "سررسید" }, { header: "مبلغ", kind: "money" }, { header: "پرداختی", kind: "money" }, { header: "مانده", kind: "money" }, { header: "روز تأخیر", kind: "number" }, { header: "جریمه", kind: "money" }, { header: "وضعیت" }],
      rows,
    };
  }

  return (
    <div>
      <button type="button" className="back" onClick={() => nav("/debts")}>
        <Icon name="back" />
        بدهی و طلب
      </button>
      <div className="page-head">
        <div>
          <h1>{contract.party_name}</h1>
          <div className="sub">
            {contract.subject || KIND_LABEL[contract.kind]} · {fmtDate(contract.start_date)} تا {fmtDate(t.endDate)}
          </div>
        </div>
        <div className="row">
          <Link to={`/debts/${contract.id}/edit`} className="icon-btn" aria-label="ویرایش">
            <Icon name="edit" />
          </Link>
          <button type="button" className="icon-btn" aria-label="حذف" onClick={() => setConfirmDel(true)}>
            <Icon name="trash" />
          </button>
        </div>
      </div>

      <div className={`hero ${owed ? "warn" : "ok"}`}>
        <div className="label">{owed ? `${verb} قابل ${contract.kind === "RECEIVABLE" ? "دریافت" : "پرداخت"} تا ${fmtDate(asOf)}` : "تسویه تا " + fmtDate(asOf)}</div>
        <div className="big num">{fmtMoney(t.payableNowRial, unit)}</div>
        <div className="meta">
          <span>
            جریمهٔ دیرکرد<b className="num">{fmtShort(t.penaltyRial, unit)}</b>
          </span>
          <span>
            سررسید بعدی<b>{fmtDate(t.nextDueDate)}</b>
          </span>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="k">مبلغ کل</div>
          <div className="v num">{fmtShort(contract.principal_rial, unit)}</div>
        </div>
        <div className="stat">
          <div className="k">جمع پرداختی</div>
          <div className="v good num">{fmtShort(t.paidRial, unit)}</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="row-between wrap" style={{ marginBottom: 6 }}>
          <h2>جدول اقساط</h2>
          <ExportMenu build={buildExport} />
        </div>
        <JalaliDateField label="محاسبه تا تاریخ" value={asOf} onChange={setAsOf} />
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>سررسید</th>
                <th>مبلغ</th>
                <th>پرداختی</th>
                <th>مانده</th>
                <th>جریمه</th>
                <th>وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {view.installments.map((x) => (
                <tr key={x.index} className={x.status === "LATE" || x.status === "PARTIAL_LATE" ? "row-late" : x.status === "PAID" ? "row-paid" : ""}>
                  <td>{toFa(x.index)}</td>
                  <td>{fmtDate(x.dueDate)}</td>
                  <td className="num">{fmtNum(rialToDisplay(x.amountRial, unit), 1)}</td>
                  <td className="num">{fmtNum(rialToDisplay(x.paidRial, unit), 1)}</td>
                  <td className="num">{fmtNum(rialToDisplay(x.remainingRial, unit), 1)}</td>
                  <td className="num" style={{ color: x.penaltyRial ? "var(--bad)" : undefined }}>
                    {x.penaltyRial ? fmtNum(rialToDisplay(x.penaltyRial, unit), 1) : "—"}
                  </td>
                  <td>
                    <span className={`chip ${STATUS[x.status].cls}`}>{STATUS[x.status].text}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <h2>پرداخت‌ها</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPaySheet(true)}>
            <Icon name="plus" />
            ثبت پرداخت
          </button>
        </div>
        {payments.length === 0 && <p className="muted">هنوز پرداختی ثبت نشده است.</p>}
        {[...payments].reverse().map((p) => (
          <div key={p.id} className="row-between" style={{ padding: "10px 0", borderTop: "1px solid var(--line)" }}>
            <div>
              <b className="num">{fmtMoney(p.amount_rial, unit)}</b>
              <div className="small muted">
                {fmtDate(p.paid_at)}
                {p.note ? ` · ${p.note}` : ""}
              </div>
            </div>
            <button type="button" className="icon-btn" aria-label="حذف پرداخت" onClick={() => delPayment(p.id)}>
              <Icon name="trash" />
            </button>
          </div>
        ))}
      </div>

      {contract.notes && (
        <div className="card">
          <h3>یادداشت</h3>
          <p style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{contract.notes}</p>
        </div>
      )}

      {paySheet && (
        <PaymentSheet
          debtId={contract.id}
          suggested={t.shortfallRial}
          onClose={() => setPaySheet(false)}
          onSaved={() => {
            setPaySheet(false);
            toast.show("پرداخت ثبت شد");
            void load();
          }}
        />
      )}
      {confirmDel && (
        <Sheet title="حذف شود؟" onClose={() => setConfirmDel(false)}>
          <p>«{contract.party_name}» و همهٔ پرداخت‌هایش برای همیشه حذف می‌شود.</p>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-danger grow" onClick={delContract}>
              بله، حذف شود
            </button>
            <button type="button" className="btn grow" onClick={() => setConfirmDel(false)}>
              انصراف
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
function PaymentSheet({ debtId, suggested, onClose, onSaved }: { debtId: string; suggested: number; onClose: () => void; onSaved: () => void }) {
  const [unitKey, setUnitKey] = useState<AmountUnitKey>("million");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mult = AMOUNT_UNITS.find((u) => u.key === unitKey)!.rial;
  const unitLab = AMOUNT_UNITS.find((u) => u.key === unitKey)!.label;

  async function save() {
    const v = parseNumber(amount);
    if (!Number.isFinite(v) || v <= 0) return setErr("مبلغ را وارد کنید");
    setBusy(true);
    const { error } = await supabase.from("debt_payments").insert({ debt_id: debtId, paid_at: date, amount_rial: Math.round(v * mult), note: note.trim() || null });
    setBusy(false);
    if (error) return setErr(error.message);
    onSaved();
  }
  return (
    <Sheet title="ثبت پرداخت" onClose={onClose}>
      <Field label="واحد">
        <div className="seg">
          {AMOUNT_UNITS.map((u) => (
            <button key={u.key} type="button" className={unitKey === u.key ? "on" : ""} onClick={() => setUnitKey(u.key)}>
              {u.label}
            </button>
          ))}
        </div>
      </Field>
      <NumberField label="مبلغ پرداختی" value={amount} onChange={setAmount} unit={unitLab} />
      {suggested > 0 && (
        <button type="button" className="btn btn-soft btn-sm" style={{ marginBottom: 12 }} onClick={() => setAmount(String(suggested / mult))}>
          کل مانده ({fmtNum(suggested / mult, 2)} {unitLab})
        </button>
      )}
      <JalaliDateField label="تاریخ پرداخت" value={date} onChange={setDate} />
      <Field label="توضیح (اختیاری)">
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {err && <p className="msg-err">{err}</p>}
      <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={save}>
        ثبت
      </button>
    </Sheet>
  );
}
