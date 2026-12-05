import { useEffect, useState } from "react";
import { computeTrialBalance, rialToDisplay } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";
import { fmtMoney, fmtNum } from "../lib/format";
import { ExportMenu } from "../components/ExportMenu";

interface Row {
  account_id: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
  debit_total_rial: number;
  credit_total_rial: number;
}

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
  return (
    <div>
      <div className="page-head">
        <h1>تراز آزمایشی</h1>
        <ExportMenu
          build={() => ({
            fileName: "bisheh-trial-balance",
            title: "تراز آزمایشی",
            currencyLabel: unit === "TOMAN" ? "تومان" : "ریال",
            columns: [{ header: "کد" }, { header: "نام حساب" }, { header: "مانده", kind: "money" }],
            rows: shown.map((r) => [r.code, r.name, rialToDisplay(r.balanceRial, unit)]),
          })}
        />
      </div>
      {!balanced && <div className="note warn" style={{ marginBottom: 12 }}>هشدار: تراز آزمایشی موازنه نیست!</div>}
      {shown.length === 0 ? (
        <div className="card empty">هنوز سندی ثبت نشده است.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>کد</th>
                <th>نام حساب</th>
                <th>مانده</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.accountId}>
                  <td className="num">{r.code}</td>
                  <td>{r.name}</td>
                  <td className="num">{fmtMoney(r.balanceRial, unit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>تعداد حساب‌های دارای مانده</td>
                <td>{fmtNum(shown.length)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
