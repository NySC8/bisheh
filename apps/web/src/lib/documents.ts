import { supabase } from "./supabaseClient";

export interface DocumentRow {
  id: string;
  title: string;
  note: string | null;
  taken_at: string;
  file_path: string | null;
  file_mime: string | null;
  pinned: boolean;
  linked_journal_entry_id: string | null;
  linked_rent_contract_id: string | null;
  linked_debt_id: string | null;
  created_at: string;
}

const BUCKET = "receipts";

/** آپلود عکس رسید در پوشهٔ خود کاربر (اجباری برای سیاست‌های Storage) */
export async function uploadReceiptImage(file: File | Blob, ext: string): Promise<{ path: string | null; error: string | null }> {
  const { data: u } = await supabase.auth.getUser();
  const uid = u.user?.id;
  if (!uid) return { path: null, error: "ابتدا وارد شوید" };
  const path = `${uid}/${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined });
  if (error) return { path: null, error: error.message };
  return { path, error: null };
}

export async function receiptUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export function documentErrorHint(msg: string): string {
  if (/relation .*documents|does not exist|schema cache|bucket/i.test(msg)) {
    return "جدول/سطل اسناد هنوز در دیتابیس ساخته نشده است. فایل supabase/UPDATE_EXISTING.sql را در SQL Editor سوپابیس اجرا کنید.";
  }
  return msg;
}
