-- بیشه: همهٔ migrationها (۰۰۰۱ تا ۰۰۰۹) در یک فایل — فقط برای دیتابیس «تازه و خالی».
-- اگر قبلاً ۰۰۰۱ تا ۰۰۰۷ را اجرا کرده‌اید، به‌جای این فایل UPDATE_EXISTING.sql را اجرا کنید.


-- ======================== 0001_settings_and_roles.sql ========================
-- تنظیمات کلی برنامه و نقش‌های کاربری
-- همه مبالغ در کل دیتابیس همیشه به ریال صحیح (bigint) ذخیره می‌شوند.
-- واحد نمایشی (تومان/ریال) فقط در app_settings ذخیره شده و صرفاً جنبه نمایشی دارد.

create type public.currency_unit as enum ('TOMAN', 'RIAL');
create type public.user_role as enum ('user', 'accountant', 'admin', 'super_admin');

create table public.app_settings (
  id boolean primary key default true,
  display_currency public.currency_unit not null default 'TOMAN',
  company_name text not null default 'BISHEH',
  updated_at timestamptz not null default now(),
  constraint single_row check (id = true)
);
insert into public.app_settings (id) values (true);

-- پروفایل هر کاربر، متصل به auth.users. نقش هرگز در کلاینت تعیین نمی‌شود؛
-- فقط از طریق تابع امن set_user_role (پایین) و توسط super_admin قابل تغییر است.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.user_role not null default 'user',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;

-- تابع کمکی: نقش کاربر جاری را بدون بازگشت بی‌نهایت RLS برمی‌گرداند
create or replace function public.current_user_role()
returns public.user_role
language sql security definer stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_super_admin()
returns boolean
language sql security definer stable
set search_path = public
as $$
  select coalesce((select role = 'super_admin' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_admin_or_above()
returns boolean
language sql security definer stable
set search_path = public
as $$
  select coalesce((select role in ('admin', 'super_admin') from public.profiles where id = auth.uid()), false);
$$;

-- خواندن تنظیمات برای همه کاربران لاگین‌شده؛ تغییر فقط برای ادمین‌ها
create policy "settings_select_all" on public.app_settings
  for select using (auth.role() = 'authenticated');
create policy "settings_update_admin" on public.app_settings
  for update using (public.is_admin_or_above());

create policy "profiles_select_own" on public.profiles
  for select using (id = auth.uid() or public.is_admin_or_above());
create policy "profiles_insert_self" on public.profiles
  for insert with check (id = auth.uid());
create policy "profiles_update_own_limited" on public.profiles
  for update using (id = auth.uid() and public.is_admin_or_above() = false)
  with check (id = auth.uid() and role = (select role from public.profiles p where p.id = auth.uid()));
create policy "profiles_update_super_admin" on public.profiles
  for update using (public.is_super_admin());

-- تغییر نقش یک کاربر؛ فقط super_admin می‌تواند صدا بزند (علاوه بر RLS، داخل تابع هم بررسی می‌شود)
create or replace function public.set_user_role(target_user_id uuid, new_role public.user_role)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'فقط مدیر ارشد سیستم می‌تواند نقش کاربران را تغییر دهد';
  end if;
  update public.profiles set role = new_role where id = target_user_id;
end;
$$;

-- هنگام ثبت‌نام کاربر جدید در auth.users، یک پروفایل پایه با نقش 'user' ساخته می‌شود
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, new.raw_user_meta_data->>'full_name', 'user');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ======================== 0002_chart_of_accounts.sql ========================
-- کدینگ حساب‌ها (دفتر حساب‌ها / Chart of Accounts)

create type public.account_type as enum ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE');

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  type public.account_type not null,
  parent_id uuid references public.accounts(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index accounts_parent_id_idx on public.accounts(parent_id);
create index accounts_type_idx on public.accounts(type);

alter table public.accounts enable row level security;

create policy "accounts_select_authenticated" on public.accounts
  for select using (auth.role() = 'authenticated');
create policy "accounts_write_accountant_up" on public.accounts
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

-- حساب‌های پایه پیش‌فرض برای شروع سریع (قابل ویرایش/افزودن توسط کاربر)
insert into public.accounts (code, name, type) values
  ('1001', 'صندوق', 'ASSET'),
  ('1002', 'بانک', 'ASSET'),
  ('1101', 'حساب‌های دریافتنی (بدهکاران)', 'ASSET'),
  ('1201', 'موجودی کالا', 'ASSET'),
  ('1301', 'دارایی‌های ثابت', 'ASSET'),
  ('1302', 'استهلاک انباشته دارایی‌های ثابت', 'ASSET'),
  ('2001', 'حساب‌های پرداختنی (بستانکاران)', 'LIABILITY'),
  ('2101', 'حقوق پرداختنی', 'LIABILITY'),
  ('2201', 'اقساط پرداختنی', 'LIABILITY'),
  ('3001', 'سرمایه', 'EQUITY'),
  ('3101', 'سود و زیان انباشته', 'EQUITY'),
  ('4001', 'فروش', 'REVENUE'),
  ('4101', 'برگشت از فروش', 'REVENUE'),
  ('5001', 'بهای تمام‌شده کالای فروش‌رفته', 'EXPENSE'),
  ('5101', 'هزینه حقوق و دستمزد', 'EXPENSE'),
  ('5201', 'هزینه استهلاک', 'EXPENSE'),
  ('5301', 'هزینه‌های عمومی و اداری', 'EXPENSE');

-- ======================== 0003_journal_entries.sql ========================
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

-- ======================== 0004_customers_sales.sql ========================
-- مشتریان، مدیریت اشتراک مشتریان، فروش/خرید و فاکتور

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  national_id text,
  address text,
  created_at timestamptz not null default now()
);

create type public.subscription_status as enum ('ACTIVE', 'EXPIRED', 'CANCELLED');

create table public.customer_subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  plan_name text not null,
  status public.subscription_status not null default 'ACTIVE',
  starts_at date not null default current_date,
  ends_at date,
  price_rial bigint not null default 0 check (price_rial >= 0),
  created_at timestamptz not null default now()
);

create type public.invoice_type as enum ('SALE', 'SALE_RETURN', 'PURCHASE');
create type public.invoice_status as enum ('DRAFT', 'CONFIRMED', 'CANCELLED');

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number bigint generated always as identity,
  type public.invoice_type not null,
  status public.invoice_status not null default 'DRAFT',
  customer_id uuid references public.customers(id),
  issued_at date not null default current_date,
  journal_entry_id uuid references public.journal_entries(id),
  total_rial bigint not null default 0 check (total_rial >= 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  client_generated_id uuid,
  synced_at timestamptz
);

create unique index invoices_client_id_idx
  on public.invoices(client_generated_id) where client_generated_id is not null;

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity numeric not null default 1 check (quantity > 0),
  unit_price_rial bigint not null check (unit_price_rial >= 0),
  line_total_rial bigint generated always as (round(quantity * unit_price_rial)) stored
);

create index invoices_customer_id_idx on public.invoices(customer_id);
create index invoice_items_invoice_id_idx on public.invoice_items(invoice_id);

alter table public.customers enable row level security;
alter table public.customer_subscriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

create policy "customers_all_authenticated_read" on public.customers
  for select using (auth.role() = 'authenticated');
create policy "customers_write_staff" on public.customers
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "subscriptions_read" on public.customer_subscriptions
  for select using (auth.role() = 'authenticated');
create policy "subscriptions_write_staff" on public.customer_subscriptions
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "invoices_read" on public.invoices
  for select using (auth.role() = 'authenticated');
create policy "invoices_write_staff" on public.invoices
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "invoice_items_read" on public.invoice_items
  for select using (auth.role() = 'authenticated');
create policy "invoice_items_write_staff" on public.invoice_items
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

-- ======================== 0005_installments_payroll_assets.sql ========================
-- اقساط و بدهی‌ها، حقوق و دستمزد، دارایی‌های ثابت و استهلاک

create type public.installment_status as enum ('PENDING', 'PAID', 'OVERDUE');

create table public.installment_plans (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id),
  total_rial bigint not null check (total_rial > 0),
  installments_count int not null check (installments_count > 0),
  starts_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.installments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.installment_plans(id) on delete cascade,
  due_date date not null,
  amount_rial bigint not null check (amount_rial > 0),
  status public.installment_status not null default 'PENDING',
  paid_at date,
  journal_entry_id uuid references public.journal_entries(id)
);

create index installments_plan_id_idx on public.installments(plan_id);
create index installments_due_date_idx on public.installments(due_date);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  national_id text,
  position text,
  base_salary_rial bigint not null default 0 check (base_salary_rial >= 0),
  hired_at date not null default current_date,
  is_active boolean not null default true
);

create table public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  period_year int not null,
  period_month int not null check (period_month between 1 and 12),
  base_salary_rial bigint not null check (base_salary_rial >= 0),
  bonuses_rial bigint not null default 0 check (bonuses_rial >= 0),
  deductions_rial bigint not null default 0 check (deductions_rial >= 0),
  net_pay_rial bigint generated always as (base_salary_rial + bonuses_rial - deductions_rial) stored,
  journal_entry_id uuid references public.journal_entries(id),
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  unique (employee_id, period_year, period_month)
);

create table public.fixed_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  purchase_date date not null,
  cost_rial bigint not null check (cost_rial > 0),
  useful_life_months int not null check (useful_life_months > 0),
  salvage_value_rial bigint not null default 0 check (salvage_value_rial >= 0),
  is_disposed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.fixed_asset_depreciation (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.fixed_assets(id) on delete cascade,
  period_year int not null,
  period_month int not null check (period_month between 1 and 12),
  amount_rial bigint not null check (amount_rial >= 0),
  journal_entry_id uuid references public.journal_entries(id),
  created_at timestamptz not null default now(),
  unique (asset_id, period_year, period_month)
);

-- استهلاک خطی ماهانه: (بهای تمام‌شده - ارزش اسقاط) / عمر مفید به ماه
create or replace function public.monthly_straight_line_depreciation(
  p_cost_rial bigint, p_salvage_rial bigint, p_useful_life_months int
) returns bigint
language sql immutable
as $$
  select round((p_cost_rial - p_salvage_rial)::numeric / p_useful_life_months);
$$;

alter table public.installment_plans enable row level security;
alter table public.installments enable row level security;
alter table public.employees enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.fixed_assets enable row level security;
alter table public.fixed_asset_depreciation enable row level security;

create policy "installment_plans_rw" on public.installment_plans
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
create policy "installments_rw" on public.installments
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
-- حقوق و دستمزد حساس‌تر است: فقط admin به بالا، نه accountant ساده
create policy "employees_rw" on public.employees
  for all using (public.is_admin_or_above())
  with check (public.is_admin_or_above());
create policy "payroll_runs_rw" on public.payroll_runs
  for all using (public.is_admin_or_above())
  with check (public.is_admin_or_above());
create policy "fixed_assets_rw" on public.fixed_assets
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
create policy "fixed_asset_depreciation_rw" on public.fixed_asset_depreciation
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

-- ======================== 0006_notifications.sql ========================
-- اعلان‌ها و یادآوری‌ها
-- ارسال اعلان سراسری فقط از طریق تابع امن send_broadcast_notification و فقط برای نقش admin/super_admin مجاز است.
-- هیچ راه مخفی یا کلید هاردکدشده‌ای برای ارسال اعلان وجود ندارد؛ کنترل دسترسی کاملاً سمت دیتابیس (RLS + SECURITY DEFINER) است.

create type public.notification_target as enum ('ALL_USERS', 'SINGLE_USER');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  target public.notification_target not null default 'ALL_USERS',
  target_user_id uuid references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.notification_reads (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;

-- هر کاربر فقط اعلان‌های عمومی یا اعلان‌های مخصوص خودش را می‌بیند
create policy "notifications_select" on public.notifications
  for select using (
    target = 'ALL_USERS' or target_user_id = auth.uid() or public.is_admin_or_above()
  );
create policy "notification_reads_own" on public.notification_reads
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- تنها راه ایجاد اعلان؛ خود تابع هم نقش را بررسی می‌کند (دفاع دوگانه، مستقل از RLS)
create or replace function public.send_broadcast_notification(
  p_title text, p_body text, p_target_user_id uuid default null
) returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_admin_or_above() then
    raise exception 'فقط ادمین یا مدیر ارشد سیستم می‌تواند اعلان ارسال کند';
  end if;
  insert into public.notifications (title, body, target, target_user_id, created_by)
  values (
    p_title, p_body,
    case when p_target_user_id is null then 'ALL_USERS' else 'SINGLE_USER' end::public.notification_target,
    p_target_user_id,
    auth.uid()
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- امکان اشتراک real-time روی این جدول برای نمایش فوری اعلان در اپ (Supabase Realtime)
alter publication supabase_realtime add table public.notifications;

-- ======================== 0007_backup_and_sync.sql ========================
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
