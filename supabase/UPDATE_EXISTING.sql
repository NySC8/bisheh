-- بیشه: بروزرسانی دیتابیس موجود (فقط ۰۰۰۸ و ۰۰۰۹)؛ چند بار اجرا شود مشکلی ندارد.


-- ======================== 0008_first_user_super_admin_and_profile_backfill.sql ========================
-- ۱) اولین کاربری که ثبت‌نام می‌کند خودکار super_admin می‌شود (مالک سیستم)؛
--    بقیه 'user' می‌مانند و فقط super_admin می‌تواند نقششان را عوض کند.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_role public.user_role;
begin
  if exists (select 1 from public.profiles) then
    v_role := 'user';
  else
    v_role := 'super_admin';
  end if;
  insert into public.profiles (id, full_name, role)
  values (new.id, new.raw_user_meta_data->>'full_name', v_role)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ۲) کاربرانی که قبل از وجود trigger ساخته شده‌اند و پروفایل ندارند:
--    قدیمی‌ترین‌شان super_admin می‌شود اگر هنوز هیچ super_admin ای نباشد.
insert into public.profiles (id, full_name, role)
select u.id, u.raw_user_meta_data->>'full_name', 'user'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

update public.profiles
set role = 'super_admin'
where id = (select id from public.profiles order by created_at asc limit 1)
  and not exists (select 1 from public.profiles where role = 'super_admin');

-- ======================== 0009_rent_contracts.sql ========================
-- رهن و اجاره: قراردادها و پرداخت‌ها (قابل اجرای مجدد، بدون خطا)
-- مبالغ همیشه ریال صحیح؛ تاریخ‌ها میلادی (نمایش جلالی در برنامه).
-- هر کاربر فقط داده‌های خودش را می‌بیند؛ ادمین‌ها همه را.

create table if not exists public.rent_contracts (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  party_name text not null,
  property_title text,
  deposit_rial bigint not null default 0 check (deposit_rial >= 0),
  monthly_rial bigint not null check (monthly_rial >= 0),
  start_date date not null,
  months int not null check (months between 1 and 600),
  penalty_rate numeric(6,2) not null default 0 check (penalty_rate >= 0 and penalty_rate <= 1000),
  penalty_mode text not null default 'monthly' check (penalty_mode in ('monthly', 'once')),
  grace_days int not null default 0 check (grace_days >= 0 and grace_days <= 365),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.rent_payments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.rent_contracts(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id),
  paid_at date not null default current_date,
  amount_rial bigint not null check (amount_rial > 0),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists rent_contracts_owner_idx on public.rent_contracts(created_by);
create index if not exists rent_payments_contract_idx on public.rent_payments(contract_id);

alter table public.rent_contracts enable row level security;
alter table public.rent_payments enable row level security;

drop policy if exists "rent_contracts_select" on public.rent_contracts;
create policy "rent_contracts_select" on public.rent_contracts
  for select using (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "rent_contracts_insert" on public.rent_contracts;
create policy "rent_contracts_insert" on public.rent_contracts
  for insert with check (created_by = auth.uid());
drop policy if exists "rent_contracts_update" on public.rent_contracts;
create policy "rent_contracts_update" on public.rent_contracts
  for update using (created_by = auth.uid() or public.is_admin_or_above())
  with check (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "rent_contracts_delete" on public.rent_contracts;
create policy "rent_contracts_delete" on public.rent_contracts
  for delete using (created_by = auth.uid() or public.is_admin_or_above());

-- پرداخت فقط روی قراردادی که کاربر می‌بیند (زیرپرسش خودش تحت RLS است)
drop policy if exists "rent_payments_select" on public.rent_payments;
create policy "rent_payments_select" on public.rent_payments
  for select using (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "rent_payments_insert" on public.rent_payments;
create policy "rent_payments_insert" on public.rent_payments
  for insert with check (
    created_by = auth.uid()
    and exists (select 1 from public.rent_contracts c where c.id = contract_id)
  );
drop policy if exists "rent_payments_update" on public.rent_payments;
create policy "rent_payments_update" on public.rent_payments
  for update using (created_by = auth.uid() or public.is_admin_or_above())
  with check (created_by = auth.uid() or public.is_admin_or_above());
drop policy if exists "rent_payments_delete" on public.rent_payments;
create policy "rent_payments_delete" on public.rent_payments
  for delete using (created_by = auth.uid() or public.is_admin_or_above());
