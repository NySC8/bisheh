import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";

export default function Dashboard() {
  const { format } = useCurrency();
  const [totals, setTotals] = useState<{ assets: number; revenue: number } | null>(null);

  useEffect(() => {
    supabase
      .from("trial_balance")
      .select("type, debit_total_rial, credit_total_rial")
      .then(({ data }) => {
        if (!data) return;
        const assets = data
          .filter((r) => r.type === "ASSET")
          .reduce((s, r) => s + (r.debit_total_rial - r.credit_total_rial), 0);
        const revenue = data
          .filter((r) => r.type === "REVENUE")
          .reduce((s, r) => s + (r.credit_total_rial - r.debit_total_rial), 0);
        setTotals({ assets, revenue });
      });
  }, []);

  return (
    <div>
      <h1>داشبورد مدیریتی</h1>
      <div style={{ display: "flex", gap: 16 }}>
        <div className="card">
          <p>مجموع دارایی‌ها</p>
          <strong>{totals ? format(totals.assets) : "..."}</strong>
        </div>
        <div className="card">
          <p>مجموع درآمد</p>
          <strong>{totals ? format(totals.revenue) : "..."}</strong>
        </div>
      </div>
    </div>
  );
}
