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
