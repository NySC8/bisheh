import { useEffect, useState } from "react";
import { computeTrialBalance, rialToDisplay } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";
import { fmtMoney } from "../lib/format";
import { ExportMenu } from "../components/ExportMenu";

interface Row {
  account_id: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
  debit_total_rial: number;
  credit_total_rial: number;
}
const GROUPS: { type: Row["type"]; label: string; hint: string }[] = [
  { type: "ASSET", label: "دارایی‌ها", hint: "چیزهایی که دارید: نقد، حساب بانکی، طلب از دیگران" },
  { type: "LIABILITY", label: "بدهی‌ها", hint: "چیزهایی که بدهکارید: وام، بدهی به تأمین‌کننده" },
  { type: "EQUITY", label: "سرمایه", hint: "سرمایهٔ آورده‌شده و سود/زیان انباشته" },
  { type: "REVENUE", label: "درآمدها", hint: "آنچه در این دوره به دست آورده‌اید" },
  { type: "EXPENSE", label: "هزینه‌ها", hint: "آنچه در این دوره خرج کرده‌اید" },
];

export default function TrialBalance() {
  const { unit } = useCurrency();
  const [rows, setRows] = useState<ReturnType<typeof computeTrialBalance>["rows"]>([]);
  const [balanced, setBalanced] = useState(true);

  useEffect(() => {
    supabase
      .from("trial_balance")
      .select("account_id, code, name, type, debit_total_rial, credit_total_rial")
      .then(({ data }) => {
        const raw = (data ?? []) as Row[];
        const accounts = raw.map((r) => ({ id: r.account_id, code: r.code, name: r.name, type: r.type }));
        const lines = raw.map((r) => ({ accountId: r.account_id, debitRial: r.debit_total_rial, creditRial: r.credit_total_rial }));
        const tb = computeTrialBalance(accounts, lines);
        setRows(tb.rows);
        setBalanced(tb.isBalanced);
      });
  }, []);

  const shown = rows.filter((r) => r.balanceRial !== 0);
  const byType = (t: Row["type"]) => shown.filter((r) => r.type === t);

  return (
    <div>
      <div className="page-head">
        <h1>تراز آزمایشی</h1>
        <ExportMenu
          build={() => ({
            fileName: "bisheh-trial-balance",
            title: "تراز آزمایشی",
            currencyLabel: unit === "TOMAN" ? "تومان" : "ریال",
            columns: [{ header: "کد" }, { header: "نام حساب" }, { header: "نوع" }, { header: "مانده", kind: "money" }],
            rows: shown.map((r) => [r.code, r.name, GROUPS.find((g) => g.type === r.type)?.label ?? r.type, rialToDisplay(r.balanceRial, unit)]),
          })}
        />
      </div>

      <div className="note" style={{ marginBottom: 14 }}>
        تراز آزمایشی یعنی: «الان هر حساب چقدر مانده دارد؟». دارایی‌ها و هزینه‌ها معمولاً مانده‌ی بدهکار (مثبت) و بدهی‌ها، سرمایه و درآمدها معمولاً مانده‌ی بستانکار دارند. اگر این گزارش خالی است، یعنی هنوز سندی ثبت نشده (از «ثبت سند حسابداری» شروع کنید).
      </div>
      {!balanced && <div className="note warn" style={{ marginBottom: 12 }}>هشدار: جمع بدهکار و بستانکار برابر نیست — یک سند نامتوازن ثبت شده است.</div>}

      {shown.length === 0 ? (
        <div className="card empty">هنوز سندی ثبت نشده است.</div>
      ) : (
        GROUPS.map((g) => {
          const items = byType(g.type);
          if (items.length === 0) return null;
          const sum = items.reduce((s, r) => s + r.balanceRial, 0);
          return (
            <div className="card" key={g.type} style={{ marginBottom: 14 }}>
              <div className="row-between" style={{ marginBottom: 2 }}>
                <h2>{g.label}</h2>
                <b className="num">{fmtMoney(sum, unit)}</b>
              </div>
              <p className="small muted" style={{ marginTop: 0, marginBottom: 10 }}>
                {g.hint}
              </p>
              <div className="table-wrap">
                <table className="table">
                  <tbody>
                    {items.map((r) => (
                      <tr key={r.accountId}>
                        <td className="num" style={{ color: "var(--muted)" }}>
                          {r.code}
                        </td>
                        <td>{r.name}</td>
                        <td className="num">{fmtMoney(r.balanceRial, unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
