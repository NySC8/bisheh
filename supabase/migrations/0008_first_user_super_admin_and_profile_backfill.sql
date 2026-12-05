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
