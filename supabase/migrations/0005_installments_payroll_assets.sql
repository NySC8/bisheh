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
