-- Admin login: admins see every MSME project and consultant, manage roles and access, and see AI usage.
-- Consultant presentation default for documents (text / tables / best fit).

alter table public.projects add column if not exists default_presentation text not null default 'auto'
  check (default_presentation in ('auto', 'text', 'tables'));

alter table public.consultants
  add column if not exists role text not null default 'consultant' check (role in ('consultant', 'admin')),
  add column if not exists is_active boolean not null default true;

-- The first consultant who signed up becomes the first admin.
update public.consultants set role = 'admin'
  where id = (select id from public.consultants order by created_at limit 1)
    and not exists (select 1 from public.consultants where role = 'admin');

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from consultants where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.is_active_consultant() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from consultants where id = auth.uid() and is_active);
$$;

-- Access: active owner, active team member, or admin.
create or replace function public.can_access_project(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_active_consultant() and (
       public.is_admin()
    or exists (select 1 from projects p where p.id = pid and p.owner_id = auth.uid())
    or exists (select 1 from project_members m where m.project_id = pid and m.consultant_id = auth.uid()));
$$;

drop policy if exists "projects insert by owner" on public.projects;
create policy "projects insert by owner" on public.projects
  for insert with check (owner_id = auth.uid() and public.is_active_consultant());
drop policy if exists "projects read by team" on public.projects;
create policy "projects read by team" on public.projects
  for select using ((owner_id = auth.uid() and public.is_active_consultant()) or public.can_access_project(id));
drop policy if exists "projects update by team" on public.projects;
create policy "projects update by team" on public.projects
  for update using ((owner_id = auth.uid() and public.is_active_consultant()) or public.can_access_project(id))
  with check ((owner_id = auth.uid() and public.is_active_consultant()) or public.can_access_project(id));

-- Admins see and manage all consultants.
create policy "admins read consultants" on public.consultants for select using (public.is_admin());
create policy "admins update consultants" on public.consultants for update using (public.is_admin()) with check (public.is_admin());

-- Admins see all AI usage.
create policy "admins read usage" on public.ai_usage for select using (public.is_admin());

-- Admins can add and remove team members on any project.
create policy "admins manage members" on public.project_members for all using (public.is_admin()) with check (public.is_admin());

-- Only admins change roles or access, nobody removes the last active admin.
create or replace function public.protect_consultant_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.email is distinct from old.email) then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Only an admin can change roles, access or sign-in email.';
    end if;
    if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active)
       and (select count(*) from consultants where role = 'admin' and is_active) <= 1 then
      raise exception 'Keep at least one active admin.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists consultants_protect_role on public.consultants;
create trigger consultants_protect_role before update on public.consultants
  for each row execute function public.protect_consultant_role();

-- Owner OR admin can add team members.
create or replace function public.add_project_member(pid uuid, member_email text) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid; cname text;
begin
  if not (public.is_admin() or exists (select 1 from projects where id = pid and owner_id = auth.uid())) then
    raise exception 'Only the owner of this MSME project or an admin can add team members.';
  end if;
  select id, coalesce(nullif(full_name, ''), email) into cid, cname
    from consultants where lower(email) = lower(trim(member_email)) and is_active;
  if cid is null then
    raise exception 'No active consultant account with this email. Ask them to create an account first.';
  end if;
  if exists (select 1 from projects where id = pid and owner_id = cid) then raise exception 'This consultant owns the project.'; end if;
  insert into project_members(project_id, consultant_id, added_by) values (pid, cid, auth.uid())
    on conflict do nothing;
  return cname;
end $$;
