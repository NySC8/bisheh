import { storeGet, storeSet } from "./storage";

// پالت‌های رسمی و سازمانی (بدون رنگ‌های شاد/بازیگوش). هرکدام فقط طیف رنگ اصلی (تاکید) برنامه را عوض می‌کند؛
// پس‌زمینه و سطح‌ها همیشه سفید/خاکستری روشن می‌مانند تا ظاهر رسمی حفظ شود.
export interface ThemePalette {
  key: string;
  label: string;
  swatch: string; // رنگ نمونه برای دایرهٔ انتخاب‌گر
  vars: Record<string, string>;
}

export const THEMES: ThemePalette[] = [
  {
    key: "forest",
    label: "سبز سازمانی",
    swatch: "#1f7a4d",
    vars: { "--g-900": "#0f3d24", "--g-700": "#15532f", "--g-600": "#1f7a4d", "--g-500": "#2a9560", "--g-100": "#dcefe3", "--g-50": "#eef7f1" },
  },
  {
    key: "navy",
    label: "سرمه‌ای",
    swatch: "#1e3a5f",
    vars: { "--g-900": "#0d1f33", "--g-700": "#16314f", "--g-600": "#1e3a5f", "--g-500": "#2c5282", "--g-100": "#dbe6f0", "--g-50": "#eef3f8" },
  },
  {
    key: "charcoal",
    label: "زغالی",
    swatch: "#3a4148",
    vars: { "--g-900": "#1c2024", "--g-700": "#2b3036", "--g-600": "#3a4148", "--g-500": "#545d66", "--g-100": "#e1e4e7", "--g-50": "#f1f2f3" },
  },
  {
    key: "steel",
    label: "آبی فولادی",
    swatch: "#2d6a83",
    vars: { "--g-900": "#163440", "--g-700": "#1f4f61", "--g-600": "#2d6a83", "--g-500": "#3f8aa6", "--g-100": "#dceaf0", "--g-50": "#eff6f9" },
  },
  {
    key: "burgundy",
    label: "زرشکی",
    swatch: "#7a2538",
    vars: { "--g-900": "#3d1019", "--g-700": "#5c1c28", "--g-600": "#7a2538", "--g-500": "#9c3550", "--g-100": "#f0dbe0", "--g-50": "#f9eff1" },
  },
];

const KEY = "bisheh.theme";

export function applyTheme(themeKey: string): void {
  const t = THEMES.find((x) => x.key === themeKey) ?? THEMES[0];
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(t.vars)) root.setProperty(k, v);
}
export async function loadTheme(): Promise<string> {
  return (await storeGet(KEY)) || THEMES[0].key;
}
export async function setTheme(themeKey: string): Promise<void> {
  await storeSet(KEY, themeKey);
  applyTheme(themeKey);
}
