import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { amountToRial, formatJalali, jalaliToIso, parseDocText, todayIso } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { AMOUNT_UNITS, type AmountUnitKey } from "../lib/rent";
import { debtErrorHint, type DebtContract, type DebtKind, type ScheduleRow } from "../lib/debts";
import { parseNumber, toFa } from "../lib/format";
import { Field, JalaliDateField, NumberField } from "../components/Fields";
import { Icon } from "../components/Icon";
import { useToast } from "../lib/toast";

const unitRial = (k: AmountUnitKey) => AMOUNT_UNITS.find((u) => u.key === k)!.rial;
const unitLabel = (k: AmountUnitKey) => AMOUNT_UNITS.find((u) => u.key === k)!.label;

/** هر خط: «۱۴۰۵/۰۲/۰۱: ۵۰۰۰۰۰» یا «۱۴۰۵/۰۲/۰۱ ۵۰۰۰۰۰» (مبلغ به واحد انتخاب‌شده) */
function parseCustomLines(text: string, mult: number): { rows: ScheduleRow[]; error: string | null } {
  const rows: ScheduleRow[] = [];
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s*[:،]?\s*([\d.]+)$/);
    if (!m) return { rows: [], error: `خط نامعتبر: «${line}» — باید مثل «۱۴۰۵/۰۲/۰۱: ۵۰۰۰۰۰» باشد` };
    const [, jy, jm, jd, amt] = m;
    rows.push({ due_date: jalaliToIso(Number(jy), Number(jm), Number(jd)), amount_rial: Math.round(Number(amt) * mult) });
  }
  rows.sort((a, b) => (a.due_date < b.due_date ? -1 : 1));
  return { rows, error: null };
}
function scheduleToLines(rows: ScheduleRow[], mult: number): string {
  return rows.map((r) => `${toFa(formatJalali(r.due_date))}: ${r.amount_rial / mult}`).join("\n");
}

export default function DebtForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();

  const [unit, setUnit] = useState<AmountUnitKey>("million");
  const [kind, setKind] = useState<DebtKind>("PAYABLE");
  const [party, setParty] = useState("");
  const [subject, setSubject] = useState("");
  const [principal, setPrincipal] = useState("");
  const [startDate, setStartDate] = useState(todayIso());
  const [count, setCount] = useState("12");
  const [freqUnit, setFreqUnit] = useState<"day" | "month">("month");
  const [freqEvery, setFreqEvery] = useState("1");
  const [customMode, setCustomMode] = useState(false);
  const [customText, setCustomText] = useState("");
  const [rate, setRate] = useState("0");
  const [mode, setMode] = useState<"monthly" | "once">("monthly");
  const [grace, setGrace] = useState("0");
  const [notes, setNotes] = useState("");
  const [firstPay, setFirstPay] = useState("");
  const [firstPayDate, setFirstPayDate] = useState(todayIso());
  const [smart, setSmart] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!editing);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("debt_contracts")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data) {
          setErr(error ? debtErrorHint(error.message) : "پیدا نشد");
          return;
        }
        const c = data as DebtContract;
        setKind(c.kind);
        setParty(c.party_name);
        setSubject(c.subject ?? "");
        setStartDate(c.start_date);
        setCount(String(c.count));
        setFreqUnit(c.frequency_unit);
        setFreqEvery(String(c.frequency_every));
        setRate(String(c.penalty_rate));
        setMode(c.penalty_mode);
        setGrace(String(c.grace_days));
        setNotes(c.notes ?? "");
        const mult = unitRial("million");
        if (c.custom_schedule && c.custom_schedule.length > 0) {
          setCustomMode(true);
          setCustomText(scheduleToLines(c.custom_schedule, mult));
        } else {
          setPrincipal(String(Number(c.principal_rial) / mult));
        }
        setLoaded(true);
      });
  }, [id]);

  function runSmart() {
    const p = parseDocText(smart);
    const r = amountToRial(p.amount, "million");
    if (!p.party && r === null) {
      toast.show("چیزی تشخیص داده نشد؛ متن را کامل‌تر بنویسید یا فرم را دستی پر کنید", "err");
      return;
    }
    if (p.kind === "lend" || p.kind === "income") setKind("RECEIVABLE");
    else if (p.kind === "borrow" || p.kind === "expense") setKind("PAYABLE");
    if (p.party) setParty(p.party);
    if (r !== null) setPrincipal(String(r / unitRial("million")));
    toast.show("فرم تا حد امکان پر شد؛ لطفاً بقیهٔ مقادیر را کامل و بررسی کنید");
  }

  async function save() {
    setErr(null);
    const mult = unitRial(unit);
    let principalRial = 0;
    let schedule: ScheduleRow[] | null = null;
    if (customMode) {
      const r = parseCustomLines(customText, mult);
      if (r.error) return setErr(r.error);
      if (r.rows.length === 0) return setErr("حداقل یک قسط وارد کنید");
      schedule = r.rows;
      principalRial = r.rows.reduce((s, x) => s + x.amount_rial, 0);
    } else {
      const p = parseNumber(principal);
      const cnt = parseNumber(count);
      const fe = parseNumber(freqEvery);
      if (!Number.isFinite(p) || p <= 0) return setErr("مبلغ کل را وارد کنید");
      if (!Number.isInteger(cnt) || cnt < 1 || cnt > 600) return setErr("تعداد قسط باید بین ۱ تا ۶۰۰ باشد");
      if (!Number.isInteger(fe) || fe < 1 || fe > 365) return setErr("فاصلهٔ اقساط معتبر نیست");
      principalRial = Math.round(p * mult);
    }
    if (!party.trim()) return setErr("نام طرف حساب را وارد کنید");
    const rt = rate.trim() === "" ? 0 : parseNumber(rate);
    const gr = grace.trim() === "" ? 0 : parseNumber(grace);
    const fp = firstPay.trim() === "" ? 0 : parseNumber(firstPay);
    if (!Number.isFinite(rt) || rt < 0 || rt > 1000) return setErr("درصد جریمه معتبر نیست");
    if (!Number.isFinite(gr) || gr < 0 || gr > 365) return setErr("مهلت (روز) معتبر نیست");

    const row = {
      kind,
      party_name: party.trim(),
      subject: subject.trim() || null,
      principal_rial: principalRial,
      start_date: startDate,
      count: schedule ? schedule.length : Math.round(parseNumber(count)),
      frequency_unit: freqUnit,
      frequency_every: schedule ? 1 : Math.round(parseNumber(freqEvery)),
      custom_schedule: schedule,
      penalty_rate: rt,
      penalty_mode: mode,
      grace_days: gr,
      notes: notes.trim() || null,
    };
    setBusy(true);
    try {
      if (editing) {
        const { error } = await supabase.from("debt_contracts").update(row).eq("id", id);
        if (error) return setErr(debtErrorHint(error.message));
        toast.show("تغییرات ذخیره شد");
        nav(`/debts/${id}`, { replace: true });
      } else {
        const { data, error } = await supabase.from("debt_contracts").insert(row).select("id").single();
        if (error || !data) return setErr(debtErrorHint(error?.message ?? "خطا در ذخیره"));
        if (fp > 0) {
          const { error: pe } = await supabase.from("debt_payments").insert({ debt_id: data.id, paid_at: firstPayDate, amount_rial: Math.round(fp * mult) });
          if (pe) toast.show("ثبت شد اما ثبت پرداخت اول ناموفق بود: " + pe.message, "err");
        }
        toast.show("ثبت شد");
        nav(`/debts/${data.id}`, { replace: true });
      }
    } finally {
      setBusy(false);
    }
  }

  const ul = unitLabel(unit);
  return (
    <div style={{ maxWidth: 640 }}>
      <button type="button" className="back" onClick={() => nav(-1)}>
        <Icon name="back" />
        بازگشت
      </button>
      <div className="page-head">
        <h1>{editing ? "ویرایش" : "بدهی/طلب جدید"}</h1>
      </div>

      {!editing && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <span style={{ color: "var(--g-600)", width: 22, height: 22, display: "inline-flex" }}>
              <Icon name="sparkle" />
            </span>
            <h3>ثبت هوشمند با یک جمله</h3>
          </div>
          <textarea className="textarea" style={{ minHeight: 70 }} placeholder="مثلاً: از علی پنج میلیون قرض گرفتم" value={smart} onChange={(e) => setSmart(e.target.value)} />
          <button type="button" className="btn btn-soft" style={{ marginTop: 8 }} onClick={runSmart} disabled={!smart.trim()}>
            <Icon name="sparkle" />
            پر کردن خودکار فرم
          </button>
        </div>
      )}

      {!loaded ? (
        <div className="empty">در حال بارگذاری...</div>
      ) : (
        <div className="card">
          <Field label="نوع">
            <div className="seg">
              <button type="button" className={kind === "RECEIVABLE" ? "on" : ""} onClick={() => setKind("RECEIVABLE")}>
                طلب من از او
              </button>
              <button type="button" className={kind === "PAYABLE" ? "on" : ""} onClick={() => setKind("PAYABLE")}>
                بدهی من به او
              </button>
            </div>
          </Field>
          <div className="grid2">
            <Field label="طرف حساب">
              <input className="input" value={party} onChange={(e) => setParty(e.target.value)} />
            </Field>
            <Field label="بابت (اختیاری)">
              <input className="input" placeholder="وام خودرو، فروش اقساطی، ..." value={subject} onChange={(e) => setSubject(e.target.value)} />
            </Field>
          </div>

          <Field label="واحد مبالغ این فرم">
            <div className="seg">
              {AMOUNT_UNITS.map((u) => (
                <button key={u.key} type="button" className={unit === u.key ? "on" : ""} onClick={() => setUnit(u.key)}>
                  {u.label}
                </button>
              ))}
            </div>
          </Field>

          <JalaliDateField label="تاریخ شروع" value={startDate} onChange={setStartDate} />

          <Field label="نوع زمان‌بندی">
            <div className="seg">
              <button type="button" className={!customMode ? "on" : ""} onClick={() => setCustomMode(false)}>
                اقساط مساوی
              </button>
              <button type="button" className={customMode ? "on" : ""} onClick={() => setCustomMode(true)}>
                دلخواه (مبلغ/تاریخ متفاوت)
              </button>
            </div>
          </Field>

          {!customMode ? (
            <>
              <NumberField label="مبلغ کل" value={principal} onChange={setPrincipal} unit={ul} />
              <div className="grid2">
                <NumberField label="تعداد قسط" value={count} onChange={setCount} unit="قسط" />
                <NumberField label={`فاصله (هر چند ${freqUnit === "month" ? "ماه" : "روز"})`} value={freqEvery} onChange={setFreqEvery} />
              </div>
              <Field label="واحد فاصلهٔ اقساط">
                <div className="seg">
                  <button type="button" className={freqUnit === "month" ? "on" : ""} onClick={() => setFreqUnit("month")}>
                    ماهانه
                  </button>
                  <button type="button" className={freqUnit === "day" ? "on" : ""} onClick={() => setFreqUnit("day")}>
                    روزانه
                  </button>
                </div>
              </Field>
              <p className="small muted" style={{ marginTop: -6 }}>
                مبلغ کل به {toFa(count || "0")} قسط مساوی تقسیم می‌شود (باقیماندهٔ تقسیم، اگر بود، به آخرین قسط اضافه می‌شود).
              </p>
            </>
          ) : (
            <Field label="اقساط (هر خط: تاریخ و مبلغ)">
              <textarea
                className="textarea ltr"
                style={{ direction: "ltr", textAlign: "left", minHeight: 120, fontFamily: "monospace" }}
                placeholder={"1405/02/01: 5000000\n1405/03/01: 3000000"}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
              />
              <p className="small muted" style={{ marginTop: 4 }}>
                هر خط یک قسط: تاریخ شمسی، دونقطه، مبلغ (به {ul}). مثال بالا را الگو قرار دهید.
              </p>
            </Field>
          )}

          {!editing && (
            <div className="grid2">
              <NumberField label="پرداختی اول (اختیاری)" value={firstPay} onChange={setFirstPay} unit={ul} />
              {parseNumber(firstPay) > 0 && <JalaliDateField label="تاریخ این پرداخت" value={firstPayDate} onChange={setFirstPayDate} />}
            </div>
          )}

          <h3 style={{ margin: "6px 0 10px" }}>جریمهٔ دیرکرد (اختیاری)</h3>
          <div className="grid2">
            <NumberField label="درصد جریمه" value={rate} onChange={setRate} unit="درصد" />
            <NumberField label="مهلت بعد از سررسید" value={grace} onChange={setGrace} unit="روز" />
          </div>
          <Field label="نحوهٔ محاسبهٔ جریمه">
            <div className="seg">
              <button type="button" className={mode === "monthly" ? "on" : ""} onClick={() => setMode("monthly")}>
                به ازای هر ماه تأخیر
              </button>
              <button type="button" className={mode === "once" ? "on" : ""} onClick={() => setMode("once")}>
                یک‌بار
              </button>
            </div>
          </Field>

          <Field label="یادداشت">
            <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>

          {err && <p className="msg-err">{err}</p>}
          <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 10 }} disabled={busy} onClick={save}>
            {busy ? "در حال ذخیره..." : editing ? "ذخیرهٔ تغییرات" : "ثبت"}
          </button>
        </div>
      )}
    </div>
  );
}
