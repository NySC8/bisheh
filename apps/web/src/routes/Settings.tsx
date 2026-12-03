import { useCurrency } from "../lib/CurrencyContext";

export default function Settings() {
  const { unit, setUnit } = useCurrency();

  return (
    <div>
      <h1>تنظیمات</h1>
      <div className="card" style={{ maxWidth: 360 }}>
        <p>واحد پول نمایشی برنامه</p>
        <select value={unit} onChange={(e) => setUnit(e.target.value as "TOMAN" | "RIAL")}>
          <option value="TOMAN">تومان</option>
          <option value="RIAL">ریال</option>
        </select>
        <p className="warning" style={{ marginTop: 8 }}>
          تغییر این مقدار فقط نحوه نمایش را تغییر می‌دهد؛ تمام داده‌ها در دیتابیس همیشه ریال ذخیره
          می‌شوند، پس خطای محاسباتی رخ نمی‌دهد.
        </p>
      </div>
    </div>
  );
}
