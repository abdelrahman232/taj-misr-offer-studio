-- TAJ MISR Offer Studio: secure employee and administrator controls
-- Run once in Supabase Dashboard > SQL Editor.
create table if not exists public.employee_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,email text,full_name text,phone text,job_title text,
 role text not null default 'sales',is_active boolean not null default false,
 permissions jsonb not null default '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":false}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.employee_profiles add column if not exists email text;
alter table public.employee_profiles add column if not exists full_name text;
alter table public.employee_profiles add column if not exists phone text;
alter table public.employee_profiles add column if not exists job_title text;
alter table public.employee_profiles add column if not exists permissions jsonb not null default '{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":false}'::jsonb;
alter table public.employee_profiles add column if not exists created_at timestamptz not null default now();
-- Allow the four application roles, including the primary admin role.
alter table public.employee_profiles drop constraint if exists employee_profiles_role_check;
alter table public.employee_profiles add constraint employee_profiles_role_check check (role in ('admin','manager','sales','viewer'));
create or replace function public.taj_handle_new_employee() returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
 insert into public.employee_profiles(user_id,email,full_name,phone,job_title,role,is_active,permissions)
 values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.raw_user_meta_data->>'phone',''),coalesce(new.raw_user_meta_data->>'job_title',''),'sales',false,'{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":false}'::jsonb)
 on conflict(user_id) do update set email=excluded.email,full_name=excluded.full_name,phone=excluded.phone,job_title=excluded.job_title;
 return new;
end; $$;
drop trigger if exists taj_create_employee_profile on auth.users;
create trigger taj_create_employee_profile after insert on auth.users for each row execute procedure public.taj_handle_new_employee();
insert into public.employee_profiles(user_id,email,full_name,role,is_active,permissions)
select id,email,coalesce(raw_user_meta_data->>'full_name','Abdelrahman Elmansy'),'admin',true,'{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":true}'::jsonb
from auth.users where lower(email)=lower('abdelrahmanelmansy676@gmail.com')
on conflict(user_id) do update set role='admin',is_active=true,permissions='{"offers":true,"availability":true,"clients":true,"cutplans":true,"payment_plans":true,"employees":true}'::jsonb;
create or replace function public.taj_admin_list_employees()
returns table(user_id uuid,email text,full_name text,phone text,job_title text,role text,is_active boolean,permissions jsonb,created_at timestamptz)
language plpgsql security definer set search_path=public,auth as $$
begin
 if not exists(select 1 from public.employee_profiles p where p.user_id=auth.uid() and p.role='admin' and p.is_active=true) then raise exception 'غير مصرح: هذه الوظيفة للمدير فقط'; end if;
 return query select p.user_id,coalesce(u.email,p.email),p.full_name,p.phone,p.job_title,p.role,p.is_active,p.permissions,p.created_at from public.employee_profiles p left join auth.users u on u.id=p.user_id order by p.created_at desc;
end; $$;
create or replace function public.taj_admin_update_employee(p_user_id uuid,p_role text default null,p_is_active boolean default null)
returns boolean language plpgsql security definer set search_path=public,auth as $$
begin
 if not exists(select 1 from public.employee_profiles p where p.user_id=auth.uid() and p.role='admin' and p.is_active=true) then raise exception 'غير مصرح: هذه الوظيفة للمدير فقط'; end if;
 if p_user_id=auth.uid() then raise exception 'لا يمكن تعديل حساب المدير الحالي'; end if;
 if p_role is not null and p_role not in ('manager','sales','viewer') then raise exception 'مستوى الصلاحية غير صالح'; end if;
 update public.employee_profiles set role=coalesce(p_role,role),is_active=coalesce(p_is_active,is_active) where user_id=p_user_id and role<>'admin';
 if not found then raise exception 'الموظف غير موجود أو حساب مدير محمي'; end if;return true;
end; $$;
alter table public.employee_profiles enable row level security;
drop policy if exists taj_employee_read_own_profile on public.employee_profiles;
create policy taj_employee_read_own_profile on public.employee_profiles for select to authenticated using(user_id=auth.uid());
grant execute on function public.taj_admin_list_employees() to authenticated;
grant execute on function public.taj_admin_update_employee(uuid,text,boolean) to authenticated;
