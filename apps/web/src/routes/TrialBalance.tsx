import { useEffect, useState } from "react";
import { computeTrialBalance } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";

interface Row {
  account_id: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
  debit_total_rial: number;
  credit_total_rial: number;
}

export default function TrialBalance() {
  const { format } = useCurrency();
  const [rows, setRows] = useState<ReturnType<typeof computeTrialBalance>["rows"]>([]);
  const [balanced, setBalanced] = useState(true);

  useEffect(() => {
    supabase
      .from("trial_balance")
      .select("account_id, code, name, type, debit_total_rial, credit_total_rial")
      .then(({ data }) => {
        const raw = (data ?? []) as Row[];
        const accounts = raw.map((r) => ({ id: r.account_id, code: r.code, name: r.name, type: r.type }));
        // ردیف‌ها از view فقط مجموع هر حساب را دارند، پس مستقیماً به صورت یک «ردیف تجمیعی» تلقی می‌شوند
        const lines = raw.map((r) => ({
          accountId: r.account_id,
          debitRial: r.debit_total_rial,
          creditRial: r.credit_total_rial,
        }));
        const tb = computeTrialBalance(accounts, lines);
        setRows(tb.rows);
        setBalanced(tb.isBalanced);
      });
  }, []);

  return (
    <div>
      <h1>تراز آزمایشی</h1>
      {!balanced && <p className="warning">هشدار: تراز آزمایشی موازنه نیست!</p>}
      <table className="card" style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>کد</th>
            <th>نام حساب</th>
            <th>مانده</th>
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((r) => r.balanceRial !== 0)
            .map((r) => (
              <tr key={r.accountId}>
                <td>{r.code}</td>
                <td>{r.name}</td>
                <td>{format(r.balanceRial)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
