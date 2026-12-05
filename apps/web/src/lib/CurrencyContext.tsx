import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { rialToDisplay, displayToRial, formatMoney, type CurrencyUnit } from "@bisheh/core-accounting";
import { supabase } from "./supabaseClient";
import { storeGet, storeSet } from "./storage";

interface CurrencyState {
  unit: CurrencyUnit;
  setUnit: (u: CurrencyUnit) => Promise<void>;
  toDisplay: (rial: number) => number;
  toRial: (display: number) => number;
  format: (rial: number) => string;
}

const CurrencyContext = createContext<CurrencyState | null>(null);
const KEY = "bisheh.unit";

// واحد پول نمایشی: ترجیح شخصی کاربر (روی همین دستگاه) و در غیر این صورت تنظیم مرکزی (app_settings).
// ذخیره‌سازی در دیتابیس همیشه ریال صحیح است.
export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<CurrencyUnit>("TOMAN");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await storeGet(KEY);
      if (local === "TOMAN" || local === "RIAL") {
        if (!cancelled) setUnitState(local);
        return;
      }
      const { data } = await supabase.from("app_settings").select("display_currency").maybeSingle();
      if (!cancelled && data?.display_currency) setUnitState(data.display_currency);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function setUnit(u: CurrencyUnit) {
    setUnitState(u);
    await storeSet(KEY, u);
    // اگر کاربر ادمین باشد، تنظیم مرکزی هم به‌روز می‌شود؛ برای کاربر عادی بی‌صدا رد می‌شود
    await supabase.from("app_settings").update({ display_currency: u }).eq("id", true);
  }

  const value: CurrencyState = {
    unit,
    setUnit,
    toDisplay: (rial: number) => rialToDisplay(rial, unit),
    toRial: (display: number) => displayToRial(display, unit),
    format: (rial: number) => formatMoney(rial, unit),
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency باید داخل CurrencyProvider استفاده شود");
  return ctx;
}
