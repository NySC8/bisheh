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
