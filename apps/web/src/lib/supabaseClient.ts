import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.error(
    "تنظیمات Supabase یافت نشد. فایل .env.local را بر اساس .env.example بسازید."
  );
}

// createClient با آدرس خالی در لحظهٔ بارگذاری خطا می‌دهد و کل برنامه سفید می‌شود؛
// پس اگر تنظیمات نبود، مقدار جایگزین می‌دهیم تا حداقل صفحهٔ ورود نمایش داده شود.
export const supabase = createClient(
  url || "https://not-configured.invalid",
  anonKey || "not-configured",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  }
);
