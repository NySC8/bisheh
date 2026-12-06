import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { amountToRial, parseRentText, todayIso } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { AMOUNT_UNITS, rentErrorHint, type AmountUnitKey, type RentContract } from "../lib/rent";
import { parseNumber } from "../lib/format";
import { Field, JalaliDateField, NumberField } from "../components/Fields";
import { Icon } from "../components/Icon";
import { useToast } from "../lib/toast";

const unitRial = (k: AmountUnitKey) => AMOUNT_UNITS.find((u) => u.key === k)!.rial;
const unitLabel = (k: AmountUnitKey) => AMOUNT_UNITS.find((u) => u.key === k)!.label;

/** بزرگ‌ترین واحدی که همهٔ مبلغ‌ها را بدون اعشار نشان بدهد */
function pickUnit(rials: number[]): AmountUnitKey {
  const nz = rials.filter((r) => r > 0);
  for (const u of AMOUNT_UNITS) if (nz.every((r) => r % u.rial === 0)) return u.key;
  return "toman";
}
const show = (rial: number, u: AmountUnitKey): string => (rial > 0 ? String(rial / unitRial(u)) : "");

export default function RentForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();

  const [unit, setUnit] = useState<AmountUnitKey>("million");
  const [party, setParty] = useState("");
  const [property, setProperty] = useState("");
  const [deposit, setDeposit] = useState("");
  const [monthly, setMonthly] = useState("");
  const [startDate, setStartDate] = useState(todayIso());
  const [months, setMonths] = useState("12");
  const [rate, setRate] = useState("4");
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
      .from("rent_contracts")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data) {
          setErr(error ? rentErrorHint(error.message) : "قرارداد پیدا نشد");
          return;
        }
        const c = data as RentContract;
        const u = pickUnit([Number(c.deposit_rial), Number(c.monthly_rial)]);
        setUnit(u);
        setParty(c.party_name);
        setProperty(c.property_title ?? "");
        setDeposit(show(Number(c.deposit_rial), u));
        setMonthly(show(Number(c.monthly_rial), u));
        setStartDate(c.start_date);
        setMonths(String(c.months));
        setRate(String(c.penalty_rate));
        setMode(c.penalty_mode);
        setGrace(String(c.grace_days));
        setNotes(c.notes ?? "");
        setLoaded(true);
      });
  }, [id]);

  function runSmart() {
    const p = parseRentText(smart);
    const depR = amountToRial(p.deposit, "million");
    const monR = amountToRial(p.monthly, "million");
    const paidR = amountToRial(p.paidNow, "million");
    if (!p.party && depR === null && monR === null && p.months === null) {
      toast.show("چیزی تشخیص داده نشد؛ مثال: «احمد مغازه رهن ۳۰۰ ماهیانه ۷ یک ساله»", "err");
      return;
    }
    const u = pickUnit([depR ?? 0, monR ?? 0, paidR ?? 0]);
    setUnit(u);
    if (p.party) setParty(p.party);
    if (p.property) setProperty(p.property);
    if (depR !== null) setDeposit(show(depR, u));
    if (monR !== null) setMonthly(show(monR, u));
    if (p.months !== null) setMonths(String(p.months));
    if (p.penaltyRatePct !== null) setRate(String(p.penaltyRatePct));
    if (paidR !== null && !editing) setFirstPay(show(paidR, u));
    toast.show("فرم پر شد؛ مقادیر را بررسی و ذخیره کنید");
  }

  async function save() {
    setErr(null);
    const mult = unitRial(unit);
    const dep = deposit.trim() === "" ? 0 : parseNumber(deposit);
    const mon = parseNumber(monthly);
    const mo = parseNumber(months);
    const rt = rate.trim() === "" ? 0 : parseNumber(rate);
    const gr = grace.trim() === "" ? 0 : parseNumber(grace);
    const fp = firstPay.trim() === "" ? 0 : parseNumber(firstPay);
    if (!party.trim()) return setErr("نام طرف حساب را وارد کنید");
    if (!Number.isFinite(mon) || mon <= 0) return setErr("مبلغ اجارهٔ ماهانه را وارد کنید");
    if (!Number.isFinite(dep) || dep < 0) return setErr("مبلغ رهن معتبر نیست");
    if (!Number.isInteger(mo) || mo < 1 || mo > 600) return setErr("مدت قرارداد باید بین ۱ تا ۶۰۰ ماه باشد");
    if (!Number.isFinite(rt) || rt < 0 || rt > 1000) return setErr("درصد جریمه معتبر نیست");
    if (!Number.isInteger(gr) || gr < 0 || gr > 365) return setErr("مهلت (روز) معتبر نیست");
    if (!Number.isFinite(fp) || fp < 0) return setErr("مبلغ پرداختی اول معتبر نیست");
    const row = {
      party_name: party.trim(),
      property_title: property.trim() || null,
      deposit_rial: Math.round(dep * mult),
      monthly_rial: Math.round(mon * mult),
      start_date: startDate,
      months: mo,
      penalty_rate: rt,
      penalty_mode: mode,
      grace_days: gr,
      notes: notes.trim() || null,
    };
    setBusy(true);
    try {
      if (editing) {
        const { error } = await supabase.from("rent_contracts").update(row).eq("id", id);
        if (error) return setErr(rentErrorHint(error.message));
        toast.show("تغییرات ذخیره شد");
        nav(`/rent/${id}`, { replace: true });
      } else {
        const { data, error } = await supabase.from("rent_contracts").insert(row).select("id").single();
        if (error || !data) return setErr(rentErrorHint(error?.message ?? "خطا در ذخیره"));
        if (fp > 0) {
          const { error: pe } = await supabase.from("rent_payments").insert({ contract_id: data.id, paid_at: firstPayDate, amount_rial: Math.round(fp * mult) });
          if (pe) toast.show("قرارداد ذخیره شد اما ثبت پرداخت ناموفق بود: " + pe.message, "err");
        }
        toast.show("قرارداد ثبت شد");
        nav(`/rent/${data.id}`, { replace: true });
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
        <h1>{editing ? "ویرایش قرارداد" : "قرارداد جدید"}</h1>
      </div>

      {!editing && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <span style={{ color: "var(--g-600)", width: 22, height: 22, display: "inline-flex" }}>
              <Icon name="sparkle" />
            </span>
            <h3>ثبت هوشمند با یک جمله</h3>
          </div>
          <textarea
            className="textarea"
            style={{ minHeight: 76 }}
            placeholder="مثلاً: احمد مغازه رو رهن کرده، ۳۰۰ رهن، ۱ ساله، ماهیانه باید ۷ بده، این ماه ۳ داده، ۴ درصد جریمه"
            value={smart}
            onChange={(e) => setSmart(e.target.value)}
          />
          <button type="button" className="btn btn-soft" style={{ marginTop: 8 }} onClick={runSmart} disabled={!smart.trim()}>
            <Icon name="sparkle" />
            پر کردن خودکار فرم
          </button>
          <p className="small muted" style={{ marginTop: 8 }}>
            اگر واحد نگویید، اعداد «میلیون تومان» حساب می‌شوند. قبل از ذخیره می‌توانید همه‌چیز را اصلاح کنید.
          </p>
        </div>
      )}

      {!loaded ? (
        <div className="empty">در حال بارگذاری...</div>
      ) : (
        <div className="card">
          <div className="grid2">
            <Field label="طرف حساب (مستأجر/مالک)">
              <input className="input" value={party} onChange={(e) => setParty(e.target.value)} />
            </Field>
            <Field label="ملک">
              <input className="input" value={property} placeholder="مغازه، واحد ۳، ..." onChange={(e) => setProperty(e.target.value)} />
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

          <div className="grid2">
            <NumberField label="مبلغ رهن (ودیعه)" value={deposit} onChange={setDeposit} unit={ul} />
            <NumberField label="اجارهٔ ماهانه" value={monthly} onChange={setMonthly} unit={ul} />
          </div>
          <div className="grid2">
            <NumberField label="مدت (ماه)" value={months} onChange={setMonths} unit="ماه" />
            {!editing && <NumberField label="پرداختی اول (اختیاری)" value={firstPay} onChange={setFirstPay} unit={ul} />}
          </div>
          <JalaliDateField label="تاریخ شروع (سررسید قسط اول)" value={startDate} onChange={setStartDate} />
          {!editing && parseNumber(firstPay) > 0 && <JalaliDateField label="تاریخ این پرداخت" value={firstPayDate} onChange={setFirstPayDate} />}

          <h3 style={{ margin: "6px 0 10px" }}>جریمهٔ دیرکرد</h3>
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
          <p className="small muted" style={{ marginTop: -4 }}>
            {mode === "monthly"
              ? "مثلاً ۴٪: روی مانده‌ی هر قسط، به ازای هر ماه کاملِ تأخیر ۴٪ اضافه می‌شود."
              : "به محض گذشتن مهلت، یک‌بار ۴٪ روی مانده‌ی قسط اضافه می‌شود."}
          </p>

          <Field label="یادداشت">
            <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>

          {err && <p className="msg-err">{err}</p>}
          <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 10 }} disabled={busy} onClick={save}>
            {busy ? "در حال ذخیره..." : editing ? "ذخیرهٔ تغییرات" : "ثبت قرارداد"}
          </button>
        </div>
      )}
    </div>
  );
}
