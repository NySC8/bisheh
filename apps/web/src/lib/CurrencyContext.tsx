import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { rialToDisplay, displayToRial, formatMoney, type CurrencyUnit } from "@bisheh/core-accounting";
import { supabase } from "./supabaseClient";

interface CurrencyState {
  unit: CurrencyUnit;
  setUnit: (u: CurrencyUnit) => Promise<void>;
  toDisplay: (rial: number) => number;
  toRial: (display: number) => number;
  format: (rial: number) => string;
}

const CurrencyContext = createContext<CurrencyState | null>(null);

// واحد پول کل برنامه از تنظیمات مرکزی (app_settings) خوانده می‌شود تا همه محاسبات،
// فاکتورها، گزارش‌ها و خروجی‌ها هماهنگ باشند. ذخیره‌سازی همیشه ریال صحیح است.
export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<CurrencyUnit>("TOMAN");

  useEffect(() => {
    supabase
      .from("app_settings")
      .select("display_currency")
      .single()
      .then(({ data }) => {
        if (data?.display_currency) setUnitState(data.display_currency);
      });
  }, []);

  async function setUnit(u: CurrencyUnit) {
    const { error } = await supabase
      .from("app_settings")
      .update({ display_currency: u })
      .eq("id", true);
    if (!error) setUnitState(u);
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
