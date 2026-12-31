-- =====================================================================
-- TAJ MISR · Offer Studio — accounts, approval and admin control
-- Run this once in Supabase Dashboard > SQL Editor > New query > Run.
-- Safe to run again: every step checks before it changes anything.
-- It never removes or deactivates an administrator account.
-- Version 2: adds the approval state and the accounts the admin creates.
-- Version 3: removes the old duplicate sign-up trigger that broke registration.
-- =====================================================================

-- 1) employee profiles table (created only if it does not exist yet)
create table if not exists public.employee_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  job_title text,
  role text not null default 'sales',
  is_active boolean not null default false,
  permissions jsonb not null default '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":false}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2) columns that may be missing on an older table
alter table public.employee_profiles add column if not exists email text;
alter table public.employee_profiles add column if not exists full_name text;
alter table public.employee_profiles add column if not exists phone text;
alter table public.employee_profiles add column if not exists job_title text;
alter table public.employee_profiles add column if not exists permissions jsonb not null default '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":false}'::jsonb;
alter table public.employee_profiles add column if not exists created_at timestamptz not null default now();
alter table public.employee_profiles add column if not exists approval text not null default 'pending';

-- 3) the owner account first: admin, active, approved, full permissions
update public.employee_profiles
   set role = 'admin',
       is_active = true,
       approval = 'approved',
       permissions = '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":true}'::jsonb
 where lower(coalesce(email,'')) = lower('abdelrahmanelmansy676@gmail.com');

-- 4) tidy old rows so the role rule below can be applied
update public.employee_profiles set role = 'sales' where role is null or role not in ('admin','manager','sales','viewer');
update public.employee_profiles set approval = 'approved' where is_active = true and approval <> 'approved';
alter table public.employee_profiles drop constraint if exists employee_profiles_role_check;
alter table public.employee_profiles add constraint employee_profiles_role_check check (role in ('admin','manager','sales','viewer'));

-- 5) safety net: if no active admin exists at all, make the oldest active
--    account the admin. This runs only when there is no admin, so it can
--    never demote or replace an existing one.
update public.employee_profiles p
   set role = 'admin',
       approval = 'approved',
       permissions = '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":true}'::jsonb
 where p.user_id = (select user_id from public.employee_profiles where is_active = true order by created_at asc nulls last limit 1)
   and not exists (select 1 from public.employee_profiles where role = 'admin' and is_active = true);

-- 6) pre-created accounts: the admin writes the person's details here,
--    and that person's sign-up is approved automatically.
create table if not exists public.employee_invites (
  email text primary key,
  full_name text,
  phone text,
  job_title text,
  role text not null default 'sales' check (role in ('manager','sales','viewer')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
alter table public.employee_invites enable row level security;

-- 7) every new sign-up lands in the profile table:
--    approved immediately if the admin created the account,
--    otherwise pending until the admin approves it.
create or replace function public.taj_handle_new_employee()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  inv public.employee_invites%rowtype;
  has_invite boolean := false;
  full_perm jsonb := '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":false}'::jsonb;
begin
  select * into inv from public.employee_invites where lower(email) = lower(new.email) and used_at is null limit 1;
  if found then
    has_invite := true;
    insert into public.employee_profiles(user_id,email,full_name,phone,job_title,role,is_active,approval,permissions)
    values(new.id, new.email,
           coalesce(nullif(inv.full_name,''), coalesce(new.raw_user_meta_data->>'full_name','')),
           coalesce(nullif(inv.phone,''), coalesce(new.raw_user_meta_data->>'phone','')),
           coalesce(nullif(inv.job_title,''), coalesce(new.raw_user_meta_data->>'job_title','')),
           coalesce(inv.role,'sales'), true, 'approved', full_perm)
    on conflict(user_id) do update
      set email = excluded.email, full_name = excluded.full_name, phone = excluded.phone,
          job_title = excluded.job_title, role = excluded.role, is_active = true, approval = 'approved';
    update public.employee_invites set used_at = now() where email = inv.email;
  else
    insert into public.employee_profiles(user_id,email,full_name,phone,job_title,role,is_active,approval,permissions)
    values(new.id, new.email,
           coalesce(new.raw_user_meta_data->>'full_name',''),
           coalesce(new.raw_user_meta_data->>'phone',''),
           coalesce(new.raw_user_meta_data->>'job_title',''),
           'sales', false, 'pending', full_perm)
    on conflict(user_id) do update
      set email = excluded.email, full_name = excluded.full_name,
          phone = excluded.phone, job_title = excluded.job_title;
  end if;
  return new;
end;
$$;

-- 7b) remove any older sign-up trigger left on auth.users: a legacy one
--     wrote an invalid role and made every new sign-up fail.
do $$
declare r record;
begin
  for r in
    select t.tgname
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'auth' and c.relname = 'users'
       and not t.tgisinternal
       and t.tgname <> 'taj_create_employee_profile'
  loop
    execute format('drop trigger if exists %I on auth.users', r.tgname);
    raise notice 'removed old sign-up trigger: %', r.tgname;
  end loop;
end $$;

drop trigger if exists taj_create_employee_profile on auth.users;
create trigger taj_create_employee_profile
  after insert on auth.users
  for each row execute procedure public.taj_handle_new_employee();

-- 8) admin-only functions used by the panel
drop function if exists public.taj_admin_list_employees();
create function public.taj_admin_list_employees()
returns table(user_id uuid, email text, full_name text, phone text, job_title text, role text, is_active boolean, approval text, permissions jsonb, created_at timestamptz)
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not exists(select 1 from public.employee_profiles p where p.user_id = auth.uid() and p.role = 'admin' and p.is_active = true) then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  return query
    select p.user_id, coalesce(u.email, p.email), p.full_name, p.phone, p.job_title, p.role, p.is_active, p.approval, p.permissions, p.created_at
      from public.employee_profiles p
      left join auth.users u on u.id = p.user_id
     order by (p.approval = 'pending' and p.is_active = false) desc, p.created_at desc;
end;
$$;

drop function if exists public.taj_admin_update_employee(uuid, text, boolean);
create function public.taj_admin_update_employee(p_user_id uuid, p_role text default null, p_is_active boolean default null, p_approval text default null)
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not exists(select 1 from public.employee_profiles p where p.user_id = auth.uid() and p.role = 'admin' and p.is_active = true) then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'لا يمكن تعديل حساب المدير الحالي';
  end if;
  if exists(select 1 from public.employee_profiles where user_id = p_user_id and role = 'admin') then
    raise exception 'حساب المدير محمي';
  end if;
  if p_role is not null and p_role not in ('manager','sales','viewer') then
    raise exception 'مستوى الصلاحية غير صالح';
  end if;
  if p_approval is not null and p_approval not in ('pending','approved','declined') then
    raise exception 'حالة الموافقة غير صالحة';
  end if;
  update public.employee_profiles
     set role = coalesce(p_role, role),
         is_active = coalesce(p_is_active, is_active),
         approval = coalesce(p_approval, approval)
   where user_id = p_user_id;
  if not found then
    raise exception 'الموظف غير موجود';
  end if;
  return true;
end;
$$;

create or replace function public.taj_admin_invite_employee(p_email text, p_full_name text default '', p_phone text default '', p_job_title text default '', p_role text default 'sales')
returns text
language plpgsql security definer set search_path = public, auth
as $$
declare
  e text := lower(trim(coalesce(p_email,'')));
  r text := coalesce(nullif(trim(p_role),''), 'sales');
begin
  if not exists(select 1 from public.employee_profiles p where p.user_id = auth.uid() and p.role = 'admin' and p.is_active = true) then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  if e = '' or position('@' in e) = 0 then
    raise exception 'اكتب بريد إلكتروني صحيح';
  end if;
  if r not in ('manager','sales','viewer') then
    raise exception 'مستوى الصلاحية غير صالح';
  end if;
  if exists(select 1 from public.employee_profiles where lower(email) = e) then
    raise exception 'الإيميل ده متسجل بالفعل — تقدر تعدله من الجدول تحت';
  end if;
  insert into public.employee_invites(email, full_name, phone, job_title, role, created_at, used_at)
  values(e, coalesce(p_full_name,''), coalesce(p_phone,''), coalesce(p_job_title,''), r, now(), null)
  on conflict(email) do update
    set full_name = excluded.full_name, phone = excluded.phone, job_title = excluded.job_title,
        role = excluded.role, created_at = now(), used_at = null;
  return 'تم إنشاء الحساب. الموظف يعمل تسجيل من صفحة تسجيل موظف جديد بنفس الإيميل ويدخل على طول.';
end;
$$;

create or replace function public.taj_admin_list_invites()
returns table(email text, full_name text, phone text, job_title text, role text, created_at timestamptz, used_at timestamptz)
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not exists(select 1 from public.employee_profiles p where p.user_id = auth.uid() and p.role = 'admin' and p.is_active = true) then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  return query select i.email, i.full_name, i.phone, i.job_title, i.role, i.created_at, i.used_at
                 from public.employee_invites i order by i.created_at desc;
end;
$$;

create or replace function public.taj_admin_revoke_invite(p_email text)
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not exists(select 1 from public.employee_profiles p where p.user_id = auth.uid() and p.role = 'admin' and p.is_active = true) then
    raise exception 'غير مصرح: هذه الوظيفة للمدير فقط';
  end if;
  delete from public.employee_invites where lower(email) = lower(coalesce(p_email,''));
  return true;
end;
$$;

-- 9) row level security: a signed-in person can read only their own profile.
--    Everything else goes through the admin functions above.
alter table public.employee_profiles enable row level security;
drop policy if exists taj_employee_read_own_profile on public.employee_profiles;
create policy taj_employee_read_own_profile on public.employee_profiles
  for select to authenticated using (user_id = auth.uid());

grant execute on function public.taj_admin_list_employees() to authenticated;
grant execute on function public.taj_admin_update_employee(uuid, text, boolean, text) to authenticated;
grant execute on function public.taj_admin_invite_employee(text, text, text, text, text) to authenticated;
grant execute on function public.taj_admin_list_invites() to authenticated;
grant execute on function public.taj_admin_revoke_invite(text) to authenticated;

-- Done. Sign out of the studio and back in: the panel appears for the admin account.


-- ===================== Version 4 =====================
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
