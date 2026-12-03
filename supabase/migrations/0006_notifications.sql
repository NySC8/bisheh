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
