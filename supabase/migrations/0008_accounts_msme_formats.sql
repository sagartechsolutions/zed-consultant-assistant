-- Accounts are created by the admin only (no self sign-up).
-- One main admin (the owner account) decides who else is an admin.
-- MSME logins: an MSME user is linked to its company project(s) and works with the consultants there.
-- Saved formats, per-parameter questionnaire answers and the employee list.

-- ---------- Accounts ----------

alter table public.consultants drop constraint if exists consultants_role_check;
alter table public.consultants add constraint consultants_role_check check (role in ('consultant', 'admin', 'msme'));
alter table public.consultants
  add column if not exists is_owner boolean not null default false,
  add column if not exists phone text not null default '',
  add column if not exists must_change_password boolean not null default false,
  add column if not exists created_by uuid references public.consultants(id) on delete set null;

-- The main admin: the account whose email is given in the setting app.owner_email when this runs
-- (select set_config('app.owner_email', '<email>', true) first), otherwise the earliest admin.
-- Every other admin becomes a consultant.
update public.consultants set is_owner = true, role = 'admin', is_active = true
  where id = coalesce(
      (select id from public.consultants
        where lower(email) = lower(nullif(current_setting('app.owner_email', true), '')) limit 1),
      (select id from public.consultants where role = 'admin' order by created_at limit 1))
    and not exists (select 1 from public.consultants where is_owner);
create unique index if not exists consultants_one_owner on public.consultants ((true)) where is_owner;
update public.consultants set role = 'consultant' where role = 'admin' and not is_owner;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from consultants where id = auth.uid() and is_owner and is_active);
$$;

-- Consultants and admins (not MSME users).
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from consultants where id = auth.uid() and is_active and role in ('consultant', 'admin'));
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from consultants where id = auth.uid() and is_active;
$$;

-- Sign-up is closed: an account is accepted only when the admin's server function created it.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  if coalesce(new.raw_app_meta_data->>'created_by_admin', 'false') <> 'true' then
    raise exception 'Sign-up is closed. Please ask your admin for a login.';
  end if;
  r := coalesce(nullif(new.raw_app_meta_data->>'app_role', ''), 'consultant');
  if r not in ('consultant', 'admin', 'msme') then r := 'consultant'; end if;
  insert into public.consultants(id, full_name, email, role, must_change_password)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email, r, true);
  return new;
end $$;

-- Role rules. Requests from the server function (no signed-in user) are checked by that function.
create or replace function public.protect_consultant_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_owner is distinct from old.is_owner and auth.uid() is not null then
    raise exception 'The main admin cannot be changed from the app.';
  end if;
  if new.role is distinct from old.role
     and (old.role = 'msme' or new.role = 'msme') then
    raise exception 'MSME logins and consultant logins are different kinds of account. Create a new login instead.';
  end if;
  if auth.uid() is not null and (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.email is distinct from old.email) then
    if not public.is_admin() then
      raise exception 'Only an admin can change roles, access or sign-in email.';
    end if;
    if old.is_owner then
      raise exception 'The main admin account cannot be switched off or changed.';
    end if;
    if (new.role = 'admin' or old.role = 'admin') and new.role is distinct from old.role and not public.is_owner() then
      raise exception 'Only the main admin can make or remove admins.';
    end if;
  end if;
  return new;
end $$;

-- ---------- MSME logins on projects ----------

alter table public.project_members
  add column if not exists member_role text not null default 'consultant' check (member_role in ('consultant', 'msme'));

-- Only consultants and admins start new MSME projects.
drop policy if exists "projects insert by owner" on public.projects;
create policy "projects insert by owner" on public.projects
  for insert with check (owner_id = auth.uid() and public.is_staff());

-- The lead consultant can be changed by an admin (allotment), never by others.
create or replace function public.keep_owner() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.owner_id is distinct from old.owner_id and not public.is_admin() then
    raise exception 'Only an admin can change the lead consultant.';
  end if;
  return new;
end $$;

-- Owner, a consultant on the project or an admin links an existing login (consultant or MSME) by email.
drop function if exists public.add_project_member(uuid, text);
create or replace function public.add_project_member(pid uuid, member_email text) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid; cname text; crole text;
begin
  if not (public.is_admin()
          or exists (select 1 from projects where id = pid and owner_id = auth.uid())
          or exists (select 1 from project_members where project_id = pid and consultant_id = auth.uid() and member_role = 'consultant')) then
    raise exception 'Only a consultant on this MSME or an admin can add people.';
  end if;
  select id, coalesce(nullif(full_name, ''), email), role into cid, cname, crole
    from consultants where lower(email) = lower(trim(member_email)) and is_active;
  if cid is null then
    raise exception 'No active login with this email. Ask the admin to create the login first.';
  end if;
  if exists (select 1 from projects where id = pid and owner_id = cid) then
    raise exception 'This person is already the lead consultant.';
  end if;
  insert into project_members(project_id, consultant_id, added_by, member_role)
    values (pid, cid, auth.uid(), case when crole = 'msme' then 'msme' else 'consultant' end)
    on conflict (project_id, consultant_id) do nothing;
  return cname;
end $$;

drop policy if exists "owner removes members" on public.project_members;
create policy "consultants remove members" on public.project_members
  for delete using (
    public.is_admin()
    or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or (public.is_staff() and public.can_access_project(project_id)));

-- MSME users prepare and edit drafts; finalizing and deactivating stay with the consultant.
create or replace function public.protect_documents() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Documents cannot be deleted. Drafts are moved to the archive instead.';
  end if;

  if auth.uid() is not null and public.my_role() = 'msme' then
    if new.status = 'final' and old.status <> 'final' then
      raise exception 'Only the consultant can finalize a document.';
    end if;
    if old.status = 'final' and new.status <> 'final' then
      raise exception 'Only the consultant can deactivate a finalized document.';
    end if;
  end if;

  if old.finalized_at is not null then
    if new.content is distinct from old.content
       or new.title is distinct from old.title
       or new.style is distinct from old.style
       or new.letterhead is distinct from old.letterhead then
      raise exception 'This document is finalized and locked. Create a new version instead.';
    end if;
    if new.status not in ('final','archived') then
      raise exception 'A finalized document cannot go back to draft.';
    end if;
  end if;

  if new.status = 'final' and old.status <> 'final' then
    new.finalized_at := now();
    new.finalized_by := coalesce(new.finalized_by, auth.uid());
  end if;
  if new.status = 'archived' and old.status <> 'archived' then
    new.archived_at := now();
  end if;

  if new.content is distinct from old.content then
    insert into public.document_versions(document_id, version, content)
      values (old.id, old.version, old.content);
    new.version := old.version + 1;
  end if;

  new.updated_at := now();
  return new;
end $$;

-- ---------- Saved formats ----------
-- A format keeps only the look and the structure (headings, table columns, order) of an approved document.
-- Company data is never stored here, so a format can be reused for any other MSME.

create table if not exists public.format_templates (
  id uuid primary key default gen_random_uuid(),
  consultant_id uuid not null references public.consultants(id) on delete cascade,
  doc_type text not null,
  name text not null,
  style_id text not null,
  presentation text not null default 'auto' check (presentation in ('auto', 'text', 'tables')),
  length text not null default 'standard' check (length in ('short', 'standard', 'detailed')),
  letterhead boolean not null default true,
  skeleton jsonb not null default '{}'::jsonb,
  shared boolean not null default false,
  source_document_id uuid references public.documents(id) on delete set null,
  times_used int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists format_templates_type on public.format_templates(consultant_id, doc_type);
alter table public.format_templates enable row level security;
create policy "formats read" on public.format_templates for select
  using (consultant_id = auth.uid() or public.is_admin() or (shared and public.is_staff()));
create policy "formats insert" on public.format_templates for insert
  with check (consultant_id = auth.uid() and public.is_staff());
create policy "formats update" on public.format_templates for update
  using (consultant_id = auth.uid() or public.is_admin()) with check (consultant_id = auth.uid() or public.is_admin());
create policy "formats delete" on public.format_templates for delete
  using (consultant_id = auth.uid() or public.is_admin());
create trigger format_templates_touch before update on public.format_templates
  for each row execute function public.touch_updated_at();

-- ---------- Questionnaire answers (company facts per parameter, all optional) ----------

create table if not exists public.param_answers (
  project_id uuid not null references public.projects(id) on delete cascade,
  parameter_no smallint not null,
  answers jsonb not null default '{}'::jsonb,
  updated_by uuid references public.consultants(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, parameter_no)
);
alter table public.param_answers enable row level security;
create policy "answers of team projects" on public.param_answers
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create trigger param_answers_touch before update on public.param_answers
  for each row execute function public.touch_updated_at();

-- ---------- Employees (optional) ----------

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  designation text not null default '',
  department text not null default '',
  qualification text not null default '',
  experience text not null default '',
  joining_date text not null default '',
  phone text not null default '',
  zed_role text not null default '',
  notes text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists employees_project on public.employees(project_id, sort);
alter table public.employees enable row level security;
create policy "employees of team projects" on public.employees
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create trigger employees_touch before update on public.employees
  for each row execute function public.touch_updated_at();

-- Documents can remember which saved format they followed.
alter table public.documents add column if not exists format_template_id uuid references public.format_templates(id) on delete set null;
