-- اسناد حسابداری دوطرفه (ثبت و مدیریت اسناد حسابداری)
-- اعتبارسنجی موازنه (جمع بدهکار = جمع بستانکار) هم در کلاینت (packages/core-accounting)
-- و هم اینجا در دیتابیس با trigger انجام می‌شود تا امنیت واقعی سمت سرور تضمین شود.

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  entry_number bigint generated always as identity,
  entry_date date not null default current_date,
  description text,
  posted boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  -- ستون‌های پشتیبانی از ثبت آفلاین و همگام‌سازی بعدی
  client_generated_id uuid,
  synced_at timestamptz
);

create unique index journal_entries_client_id_idx
  on public.journal_entries(client_generated_id)
  where client_generated_id is not null;

create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.journal_entries(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  debit_rial bigint not null default 0 check (debit_rial >= 0),
  credit_rial bigint not null default 0 check (credit_rial >= 0),
  description text,
  constraint one_side_only check (not (debit_rial > 0 and credit_rial > 0)),
  constraint not_both_zero check (debit_rial > 0 or credit_rial > 0)
);

create index journal_lines_entry_id_idx on public.journal_lines(entry_id);
create index journal_lines_account_id_idx on public.journal_lines(account_id);

-- تابع بررسی موازنه یک سند؛ پیش از posted=true فراخوانی می‌شود
create or replace function public.check_entry_balanced(p_entry_id uuid)
returns boolean
language sql stable
as $$
  select coalesce(sum(debit_rial), 0) = coalesce(sum(credit_rial), 0)
    and coalesce(sum(debit_rial), 0) > 0
  from public.journal_lines
  where entry_id = p_entry_id;
$$;

create or replace function public.enforce_balanced_on_post()
returns trigger
language plpgsql
as $$
begin
  if new.posted = true and (old.posted is distinct from true) then
    if not public.check_entry_balanced(new.id) then
      raise exception 'سند حسابداری موازنه نیست؛ جمع بدهکار باید برابر جمع بستانکار باشد';
    end if;
  end if;
  -- سند ثبت‌شده (posted) دیگر قابل ویرایش نیست؛ باید سند اصلاحی جدید زده شود
  if old.posted = true and new.posted = true and (
       new.entry_date is distinct from old.entry_date or
       new.description is distinct from old.description
     ) then
    raise exception 'سند ثبت‌شده (posted) قابل ویرایش نیست؛ یک سند اصلاحی جدید ثبت کنید';
  end if;
  return new;
end;
$$;

create trigger journal_entries_balance_check
  before update on public.journal_entries
  for each row execute function public.enforce_balanced_on_post();

-- جلوگیری از تغییر/حذف ردیف‌های سندی که قبلاً posted شده
create or replace function public.protect_posted_lines()
returns trigger
language plpgsql
as $$
declare
  v_posted boolean;
begin
  select posted into v_posted from public.journal_entries
    where id = coalesce(new.entry_id, old.entry_id);
  if v_posted then
    raise exception 'امکان تغییر ردیف‌های یک سند ثبت‌شده (posted) وجود ندارد';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger journal_lines_protect_posted
  before update or delete on public.journal_lines
  for each row execute function public.protect_posted_lines();

alter table public.journal_entries enable row level security;
alter table public.journal_lines enable row level security;

create policy "journal_entries_select" on public.journal_entries
  for select using (auth.role() = 'authenticated');
create policy "journal_entries_write" on public.journal_entries
  for insert with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
create policy "journal_entries_update" on public.journal_entries
  for update using (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "journal_lines_select" on public.journal_lines
  for select using (auth.role() = 'authenticated');
create policy "journal_lines_write" on public.journal_lines
  for insert with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
create policy "journal_lines_update" on public.journal_lines
  for update using (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
create policy "journal_lines_delete" on public.journal_lines
  for delete using (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

-- نمای تراز آزمایشی آماده (برای گزارش‌گیری سریع سمت کلاینت)
create or replace view public.trial_balance as
select
  a.id as account_id,
  a.code,
  a.name,
  a.type,
  coalesce(sum(jl.debit_rial), 0) as debit_total_rial,
  coalesce(sum(jl.credit_rial), 0) as credit_total_rial
from public.accounts a
left join public.journal_lines jl on jl.account_id = a.id
left join public.journal_entries je on je.id = jl.entry_id and je.posted = true
group by a.id, a.code, a.name, a.type
order by a.code;
