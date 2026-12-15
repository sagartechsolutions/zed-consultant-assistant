-- Logins made by the admin: the auth server stores app_metadata only after the user row is inserted,
-- so the sign-up trigger cannot see it. Instead, the admin-users function first writes the new email
-- here (service role only), and the trigger accepts a new user only when that email is waiting here.

create table if not exists public.pending_logins (
  email text primary key,
  role text not null check (role in ('consultant', 'admin', 'msme')),
  full_name text not null default '',
  created_by uuid references public.consultants(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.pending_logins enable row level security;
-- No policies on purpose: only the service role (the admin-users function) can read or write it.
revoke all on public.pending_logins from anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.pending_logins;
begin
  select * into p from public.pending_logins
    where email = lower(new.email) and created_at > now() - interval '15 minutes';
  if not found then
    raise exception 'Sign-up is closed. Please ask your admin for a login.';
  end if;
  delete from public.pending_logins where email = p.email;
  insert into public.consultants(id, full_name, email, role, must_change_password, created_by)
  values (new.id, coalesce(nullif(p.full_name, ''), new.raw_user_meta_data->>'full_name', ''), new.email, p.role, true, p.created_by);
  return new;
end $$;
