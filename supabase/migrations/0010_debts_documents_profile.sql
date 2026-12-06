-- نسخهٔ ۲: بدهی و طلب عمومی (نه فقط رهن)، اسناد و رسیدها (عکس + یادداشت + سنجاق)، و فیلدهای پروفایل پیشرفته.
-- این فایل با اجرای دوباره مشکلی ندارد (idempotent).

-- ========== بدهی و طلب عمومی ==========
do $$ begin
  create type public.debt_kind as enum ('RECEIVABLE', 'PAYABLE'); -- RECEIVABLE: طلب من از دیگری | PAYABLE: بدهی من به دیگری
exception when duplicate_object then null; end $$;

create table if not exists public.debt_contracts (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  kind public.debt_kind not null,
  party_name text not null,
  subject text, -- بابت چی (مثلاً «وام خرید خودرو»، «فروش اقساطی یخچال»)
  principal_rial bigint not null check (principal_rial > 0),
  start_date date not null,
  count int not null check (count between 1 and 600),
  frequency_unit text not null default 'month' check (frequency_unit in ('day', 'month')),
  frequency_every int not null default 1 check (frequency_every between 1 and 365),
  -- اگر می‌خواهید اقساط دلخواه (نامساوی/نامنظم) باشند، آرایه‌ای از {due_date, amount_rial} اینجا بگذارید؛
  -- اگر خالی باشد، اقساط به‌طور خودکار و مساوی از principal_rial/count ساخته می‌شوند.
  custom_schedule jsonb,
  penalty_rate numeric(6,2) not null default 0 check (penalty_rate >= 0 and penalty_rate <= 1000),
  penalty_mode text not null default 'monthly' check (penalty_mode in ('monthly', 'once')),
  grace_days int not null default 0 check (grace_days >= 0 and grace_days <= 365),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debt_contracts(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id),
  paid_at date not null default current_date,
  amount_rial bigint not null check (amount_rial > 0),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists debt_contracts_owner_idx on public.debt_contracts(created_by);
create index if not exists debt_payments_debt_idx on public.debt_payments(debt_id);

alter table public.debt_contracts enable row level security;
alter table public.debt_payments enable row level security;

drop policy if exists "debt_contracts_select" on public.debt_contracts;
create policy "debt_contracts_select" on public.debt_contracts for select using (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "debt_contracts_insert" on public.debt_contracts;
create policy "debt_contracts_insert" on public.debt_contracts for insert with check (created_by = auth.uid());
drop policy if exists "debt_contracts_update" on public.debt_contracts;
create policy "debt_contracts_update" on public.debt_contracts for update using (created_by = auth.uid() or public.is_admin_or_above()) with check (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "debt_contracts_delete" on public.debt_contracts;
create policy "debt_contracts_delete" on public.debt_contracts for delete using (created_by = auth.uid() or public.is_admin_or_above());

drop policy if exists "debt_payments_select" on public.debt_payments;
create policy "debt_payments_select" on public.debt_payments for select using (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "debt_payments_insert" on public.debt_payments;
create policy "debt_payments_insert" on public.debt_payments for insert with check (created_by = auth.uid() and exists (select 1 from public.debt_contracts d where d.id = debt_id));
drop policy if exists "debt_payments_update" on public.debt_payments;
create policy "debt_payments_update" on public.debt_payments for update using (created_by = auth.uid() or public.is_admin_or_above()) with check (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "debt_payments_delete" on public.debt_payments;
create policy "debt_payments_delete" on public.debt_payments for delete using (created_by = auth.uid() or public.is_admin_or_above());

-- ========== اسناد و رسیدها (عکس + یادداشت + سنجاق) ==========
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  title text not null default '',
  note text,
  taken_at date not null default current_date,
  file_path text, -- مسیر در Storage (bucket: receipts)؛ می‌تواند خالی باشد (فقط یادداشت، بدون عکس)
  file_mime text,
  pinned boolean not null default false,
  linked_journal_entry_id uuid references public.journal_entries(id) on delete set null,
  linked_rent_contract_id uuid references public.rent_contracts(id) on delete set null,
  linked_debt_id uuid references public.debt_contracts(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists documents_owner_idx on public.documents(created_by);
create index if not exists documents_pinned_idx on public.documents(pinned);

alter table public.documents enable row level security;
drop policy if exists "documents_select" on public.documents;
create policy "documents_select" on public.documents for select using (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "documents_insert" on public.documents;
create policy "documents_insert" on public.documents for insert with check (created_by = auth.uid());
drop policy if exists "documents_update" on public.documents;
create policy "documents_update" on public.documents for update using (created_by = auth.uid() or public.is_admin_or_above()) with check (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "documents_delete" on public.documents;
create policy "documents_delete" on public.documents for delete using (created_by = auth.uid() or public.is_admin_or_above());

-- سطل ذخیرهٔ خصوصی برای عکس رسیدها؛ هر کاربر فقط پوشهٔ خودش (uid/...) را می‌بیند
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

drop policy if exists "receipts_rw_own_folder" on storage.objects;
create policy "receipts_rw_own_folder" on storage.objects
  for all using (
    bucket_id = 'receipts'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.is_admin_or_above())
  )
  with check (
    bucket_id = 'receipts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ========== پروفایل پیشرفته ==========
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists avatar_color text;
