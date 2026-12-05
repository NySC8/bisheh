import { useMemo } from "react";
import { JALALI_MONTHS, isoToJalali, jalaliMonthLength, jalaliToIso, todayIso } from "@bisheh/core-accounting";
import { toFa } from "../lib/format";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="lab">{label}</span>
      {children}
    </label>
  );
}

/** ورودی عدد/مبلغ با برچسب واحد؛ ارقام فارسی هم پذیرفته می‌شود */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <div className="input-unit">
        <input className="input" inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        {unit && <em>{unit}</em>}
      </div>
    </Field>
  );
}

/** تاریخ جلالی با سه لیست کشویی (سال / ماه / روز)؛ مقدار و خروجی ISO میلادی */
export function JalaliDateField({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const j = useMemo(() => isoToJalali(value || todayIso()), [value]);
  const thisYear = isoToJalali(todayIso()).jy;
  const years: number[] = [];
  for (let y = thisYear - 12; y <= thisYear + 12; y += 1) years.push(y);
  if (!years.includes(j.jy)) years.push(j.jy);
  years.sort((a, b) => a - b);
  const days = jalaliMonthLength(j.jy, j.jm);

  const set = (patch: Partial<{ jy: number; jm: number; jd: number }>) => {
    const n = { ...j, ...patch };
    n.jd = Math.min(n.jd, jalaliMonthLength(n.jy, n.jm));
    onChange(jalaliToIso(n.jy, n.jm, n.jd));
  };
  return (
    <div className="field">
      <span className="lab">{label}</span>
      <div className="grid3">
        <select className="select" value={j.jd} onChange={(e) => set({ jd: Number(e.target.value) })} aria-label="روز">
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {toFa(d)}
            </option>
          ))}
        </select>
        <select className="select" value={j.jm} onChange={(e) => set({ jm: Number(e.target.value) })} aria-label="ماه">
          {JALALI_MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select className="select" value={j.jy} onChange={(e) => set({ jy: Number(e.target.value) })} aria-label="سال">
          {years.map((y) => (
            <option key={y} value={y}>
              {toFa(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
