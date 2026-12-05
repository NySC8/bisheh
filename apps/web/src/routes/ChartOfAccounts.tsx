import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { ExportMenu } from "../components/ExportMenu";

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
}
const TYPE_FA: Record<string, string> = { ASSET: "دارایی", LIABILITY: "بدهی", EQUITY: "سرمایه", REVENUE: "درآمد", EXPENSE: "هزینه" };
const TYPE_CLS: Record<string, string> = { ASSET: "green", LIABILITY: "orange", EQUITY: "", REVENUE: "green", EXPENSE: "red" };

export default function ChartOfAccounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  useEffect(() => {
    supabase.from("accounts").select("id, code, name, type").order("code").then(({ data }) => setAccounts(data ?? []));
  }, []);

  return (
    <div>
      <div className="page-head">
        <h1>کدینگ حساب‌ها</h1>
        <ExportMenu
          build={() => ({
            fileName: "bisheh-accounts",
            title: "کدینگ حساب‌ها",
            columns: [{ header: "کد" }, { header: "نام حساب" }, { header: "نوع" }],
            rows: accounts.map((a) => [a.code, a.name, TYPE_FA[a.type] ?? a.type]),
          })}
        />
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>کد</th>
              <th>نام حساب</th>
              <th>نوع</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id}>
                <td className="num">{a.code}</td>
                <td>{a.name}</td>
                <td>
                  <span className={`chip ${TYPE_CLS[a.type] ?? ""}`}>{TYPE_FA[a.type] ?? a.type}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
