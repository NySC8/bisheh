import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
}

export default function ChartOfAccounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);

  useEffect(() => {
    supabase
      .from("accounts")
      .select("id, code, name, type")
      .order("code")
      .then(({ data }) => setAccounts(data ?? []));
  }, []);

  return (
    <div>
      <h1>کدینگ حساب‌ها</h1>
      <table className="card" style={{ width: "100%", borderCollapse: "collapse" }}>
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
              <td>{a.code}</td>
              <td>{a.name}</td>
              <td>{a.type}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
