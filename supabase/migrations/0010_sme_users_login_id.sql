-- SME (Subject Matter Expert) users replace the MSME company logins. An SME does the same work as a
-- consultant (lead an MSME, prepare, edit, finalize); only the name differs.
-- The admin can also give a user an optional login ID to sign in with instead of the email.
-- An admin can create an MSME for, or allot it to, any consultant or SME.

-- ---------- Roles ----------
alter table public.consultants drop constraint if exists consultants_role_check;
update public.consultants set role = 'sme' where role = 'msme';
alter table public.consultants add constraint consultants_role_check check (role in ('consultant', 'sme', 'admin'));

alter table public.consultants add column if not exists login_id text;
create unique index if not exists consultants_login_id on public.consultants (lower(login_id))
  where login_id is not null and login_id <> '';

alter table public.project_members drop constraint if exists project_members_member_role_check;
update public.project_members set member_role = 'sme' where member_role = 'msme';
alter table public.project_members add constraint project_members_member_role_check check (member_role in ('consultant', 'sme'));

alter table public.pending_logins drop constraint if exists pending_logins_role_check;
update public.pending_logins set role = 'sme' where role = 'msme';
alter table public.pending_logins add constraint pending_logins_role_check check (role in ('consultant', 'sme', 'admin'));
alter table public.pending_logins add column if not exists login_id text;

-- Consultants, SMEs and admins: everyone who works on MSMEs.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from consultants where id = auth.uid() and is_active and role in ('consultant', 'sme', 'admin'));
$$;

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
  insert into public.consultants(id, full_name, email, role, must_change_password, created_by, login_id)
  values (new.id, coalesce(nullif(p.full_name, ''), new.raw_user_meta_data->>'full_name', ''), new.email, p.role, true,
          p.created_by, nullif(p.login_id, ''));
  return new;
end $$;

-- Role rules. Requests from the server function (no signed-in user) are checked by that function.
create or replace function public.protect_consultant_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_owner is distinct from old.is_owner and auth.uid() is not null then
    raise exception 'The main admin cannot be changed from the app.';
  end if;
  if auth.uid() is not null and (new.role is distinct from old.role or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email or new.login_id is distinct from old.login_id) then
    if not public.is_admin() then
      raise exception 'Only an admin can change roles, access, sign-in email or login ID.';
    end if;
    if old.is_owner and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
      raise exception 'The main admin account cannot be switched off or changed.';
    end if;
    if (new.role = 'admin' or old.role = 'admin') and new.role is distinct from old.role and not public.is_owner() then
      raise exception 'Only the main admin can make or remove admins.';
    end if;
  end if;
  return new;
end $$;

-- ---------- Teams ----------
create or replace function public.add_project_member(pid uuid, member_email text) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid; cname text; crole text;
begin
  if not (public.is_admin()
          or exists (select 1 from projects where id = pid and owner_id = auth.uid())
          or exists (select 1 from project_members where project_id = pid and consultant_id = auth.uid())) then
    raise exception 'Only someone on this MSME or an admin can add people.';
  end if;
  select id, coalesce(nullif(full_name, ''), email), role into cid, cname, crole
    from consultants where (lower(email) = lower(trim(member_email)) or lower(login_id) = lower(trim(member_email))) and is_active;
  if cid is null then
    raise exception 'No active login with this email or login ID. Ask the admin to create the login first.';
  end if;
  if exists (select 1 from projects where id = pid and owner_id = cid) then
    raise exception 'This person is already the lead.';
  end if;
  insert into project_members(project_id, consultant_id, added_by, member_role)
    values (pid, cid, auth.uid(), case when crole = 'sme' then 'sme' else 'consultant' end)
    on conflict (project_id, consultant_id) do nothing;
  return cname;
end $$;

drop policy if exists "consultants remove members" on public.project_members;
create policy "team removes members" on public.project_members
  for delete using (
    public.is_admin()
    or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or (public.is_staff() and public.can_access_project(project_id)));

-- An admin can create an MSME for any consultant or SME (bulk import and allotment).
drop policy if exists "projects insert by owner" on public.projects;
create policy "projects insert by owner" on public.projects
  for insert with check ((owner_id = auth.uid() and public.is_staff()) or public.is_admin());

-- ---------- Documents: everyone on the team may finalize ----------
create or replace function public.protect_documents() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Documents cannot be deleted. Drafts are moved to the archive instead.';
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
