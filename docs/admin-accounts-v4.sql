-- =====================================================================
-- TAJ MISR · Offer Studio — version 4
-- Owner-only: set a new password for an employee, delete an employee.
-- Run once in Supabase Dashboard > SQL Editor. Safe to run again.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- who counts as the owner (admin + active)
create or replace function public.taj_is_owner()
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists(
    select 1 from public.employee_profiles p
     where p.user_id = auth.uid() and p.role = 'admin' and p.is_active = true
  );
$$;

-- set a new password for one employee, and end that employee's open sessions
create or replace function public.taj_admin_set_password(p_user_id uuid, p_password text)
returns boolean
language plpgsql security definer set search_path = public, auth, extensions
as $$
begin
  if not public.taj_is_owner() then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'كلمة سر حسابك تتغير من صفحة الدخول';
  end if;
  if exists(select 1 from public.employee_profiles where user_id = p_user_id and role = 'admin') then
    raise exception 'حساب المدير محمي';
  end if;
  if p_password is null or length(p_password) < 10 then
    raise exception 'كلمة السر قصيرة جدًا';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user_id;
  if not found then
    raise exception 'الحساب غير موجود';
  end if;
  delete from auth.sessions where user_id = p_user_id;
  begin
    delete from auth.refresh_tokens where user_id = p_user_id::text;
  exception when undefined_table then null;
  end;
  return true;
end;
$$;

-- delete one employee completely, and free the email for a fresh sign-up
create or replace function public.taj_admin_delete_employee(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
declare
  e text;
begin
  if not public.taj_is_owner() then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'لا يمكن حذف حسابك أنت';
  end if;
  if exists(select 1 from public.employee_profiles where user_id = p_user_id and role = 'admin') then
    raise exception 'حساب المدير محمي';
  end if;
  select lower(coalesce(p.email, u.email)) into e
    from public.employee_profiles p left join auth.users u on u.id = p.user_id
   where p.user_id = p_user_id;
  if e is not null then
    delete from public.employee_invites where lower(email) = e;
  end if;
  delete from auth.users where id = p_user_id;
  if not found then
    raise exception 'الحساب غير موجود';
  end if;
  return true;
end;
$$;

-- only a signed-in user may call them; anonymous callers are refused by Postgres itself
revoke all on function public.taj_admin_set_password(uuid, text) from public;
revoke all on function public.taj_admin_delete_employee(uuid) from public;
revoke all on function public.taj_admin_set_password(uuid, text) from anon;
revoke all on function public.taj_admin_delete_employee(uuid) from anon;
grant execute on function public.taj_admin_set_password(uuid, text) to authenticated;
grant execute on function public.taj_admin_delete_employee(uuid) to authenticated;

-- self-test: one row back, every column true
select public.taj_is_owner() is not null as owner_fn_ok,
       length(extensions.crypt('self-test-password', extensions.gen_salt('bf'))) = 60 as crypt_ok,
       to_regclass('auth.sessions') is not null as sessions_ok;
