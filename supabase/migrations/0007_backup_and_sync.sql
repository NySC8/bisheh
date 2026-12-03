-- پشتیبان‌گیری/بازیابی و صف همگام‌سازی اطلاعات آفلاین

create type public.backup_status as enum ('RUNNING', 'SUCCESS', 'FAILED');

create table public.backup_logs (
  id uuid primary key default gen_random_uuid(),
  status public.backup_status not null default 'RUNNING',
  triggered_by uuid references public.profiles(id),
  note text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  storage_path text -- مسیر فایل پشتیبان در Supabase Storage
);

-- صف همگام‌سازی: وقتی اپ آفلاین است، تغییرات محلی اینجا صف می‌شوند تا پس از اتصال اینترنت پردازش شوند.
-- این جدول فقط لاگ رسیدگی را نگه می‌دارد؛ خودِ داده‌های دامنه (سند حسابداری، فاکتور و ...) با
-- client_generated_id در جداول اصلی درج می‌شوند تا تکراری درج نشوند (idempotent upsert).
create type public.sync_operation as enum ('INSERT', 'UPDATE', 'DELETE');
create type public.sync_status as enum ('PENDING', 'SYNCED', 'CONFLICT', 'FAILED');

create table public.sync_queue_log (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  table_name text not null,
  record_client_id uuid not null,
  operation public.sync_operation not null,
  status public.sync_status not null default 'PENDING',
  error_message text,
  created_at timestamptz not null default now(),
  synced_at timestamptz,
  created_by uuid references public.profiles(id)
);

create index sync_queue_log_status_idx on public.sync_queue_log(status);
create index sync_queue_log_device_idx on public.sync_queue_log(device_id);

alter table public.backup_logs enable row level security;
alter table public.sync_queue_log enable row level security;

create policy "backup_logs_admin_only" on public.backup_logs
  for all using (public.is_admin_or_above()) with check (public.is_admin_or_above());

create policy "sync_queue_log_own_or_admin" on public.sync_queue_log
  for all using (created_by = auth.uid() or public.is_admin_or_above())
  with check (created_by = auth.uid() or public.is_admin_or_above());

comment on table public.sync_queue_log is
  'لاگ همگام‌سازی رکوردهای ثبت‌شده آفلاین. قبل از هر عملیات پرخطر (مثل بازیابی پشتیبان)،
   اپ باید بررسی کند که رکورد PENDING باقی‌مانده وجود ندارد تا اطلاعات همگام‌نشده از بین نرود.';
