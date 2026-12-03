import { useEffect, useState } from "react";
import { validateJournalEntry } from "@bisheh/core-accounting";
import { supabase } from "../lib/supabaseClient";
import { useCurrency } from "../lib/CurrencyContext";

interface Account {
  id: string;
  code: string;
  name: string;
}
interface LineDraft {
  accountId: string;
  side: "debit" | "credit";
  amountDisplay: string;
}

const emptyLine = (): LineDraft => ({ accountId: "", side: "debit", amountDisplay: "" });

export default function JournalEntries() {
  const { toRial } = useCurrency();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([emptyLine(), emptyLine()]);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("accounts").select("id, code, name").order("code").then(({ data }) => setAccounts(data ?? []));
  }, []);

  function updateLine(idx: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  async function submit() {
    setMessage(null);
    const rialLines = lines.map((l) => {
      const rial = l.amountDisplay ? toRial(Number(l.amountDisplay)) : 0;
      return {
        accountId: l.accountId,
        debitRial: l.side === "debit" ? rial : 0,
        creditRial: l.side === "credit" ? rial : 0,
      };
    });

    const result = validateJournalEntry(rialLines);
    setErrors(result.errors);
    if (!result.valid) return;

    const { data: entry, error: entryErr } = await supabase
      .from("journal_entries")
      .insert({ description })
      .select()
      .single();
    if (entryErr || !entry) {
      setErrors([entryErr?.message ?? "خطا در ثبت سند"]);
      return;
    }

    const { error: linesErr } = await supabase.from("journal_lines").insert(
      rialLines.map((l) => ({
        entry_id: entry.id,
        account_id: l.accountId,
        debit_rial: l.debitRial,
        credit_rial: l.creditRial,
      }))
    );
    if (linesErr) {
      setErrors([linesErr.message]);
      return;
    }

    const { error: postErr } = await supabase
      .from("journal_entries")
      .update({ posted: true })
      .eq("id", entry.id);
    if (postErr) {
      setErrors([postErr.message]);
      return;
    }

    setMessage("سند با موفقیت ثبت و تأیید شد");
    setDescription("");
    setLines([emptyLine(), emptyLine()]);
  }

  return (
    <div>
      <h1>ثبت سند حسابداری</h1>
      <div className="card">
        <input
          placeholder="شرح سند"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ width: "100%", marginBottom: 12 }}
        />
        {lines.map((line, idx) => (
          <div key={idx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <select value={line.accountId} onChange={(e) => updateLine(idx, { accountId: e.target.value })}>
              <option value="">انتخاب حساب...</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} - {a.name}
                </option>
              ))}
            </select>
            <select value={line.side} onChange={(e) => updateLine(idx, { side: e.target.value as "debit" | "credit" })}>
              <option value="debit">بدهکار</option>
              <option value="credit">بستانکار</option>
            </select>
            <input
              placeholder="مبلغ"
              value={line.amountDisplay}
              onChange={(e) => updateLine(idx, { amountDisplay: e.target.value })}
            />
          </div>
        ))}
        <button type="button" onClick={() => setLines((prev) => [...prev, emptyLine()])}>
          + افزودن ردیف
        </button>
        <div style={{ marginTop: 12 }}>
          <button className="btn-primary" onClick={submit}>
            ثبت و تأیید سند
          </button>
        </div>
        {errors.length > 0 && (
          <ul className="warning">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        {message && <p>{message}</p>}
      </div>
    </div>
  );
}
