-- Team logins: an MSME project can be shared with other consultants.
-- Letterhead / logo images per project.

-- Consultants get their sign-in email (so the owner can add a teammate by email).
alter table public.consultants add column if not exists email text;
update public.consultants c set email = u.email from auth.users u where u.id = c.id and c.email is null;
create unique index if not exists consultants_email on public.consultants(lower(email));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.consultants(id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email);
  return new;
end $$;

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  consultant_id uuid not null references public.consultants(id) on delete cascade,
  added_by uuid references public.consultants(id),
  added_at timestamptz not null default now(),
  primary key (project_id, consultant_id)
);

-- True when the signed-in consultant owns the project or was added to it.
create or replace function public.can_access_project(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects p where p.id = pid and p.owner_id = auth.uid())
      or exists (select 1 from project_members m where m.project_id = pid and m.consultant_id = auth.uid());
$$;

-- Owner adds a teammate by email; returns the teammate's name, or an error.
create or replace function public.add_project_member(pid uuid, member_email text) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid; cname text;
begin
  if not exists (select 1 from projects where id = pid and owner_id = auth.uid()) then
    raise exception 'Only the owner of this MSME project can add team members.';
  end if;
  select id, coalesce(nullif(full_name, ''), email) into cid, cname
    from consultants where lower(email) = lower(trim(member_email));
  if cid is null then
    raise exception 'No consultant account with this email. Ask them to create an account first.';
  end if;
  if cid = auth.uid() then raise exception 'You already own this project.'; end if;
  insert into project_members(project_id, consultant_id, added_by) values (pid, cid, auth.uid())
    on conflict do nothing;
  return cname;
end $$;

alter table public.project_members enable row level security;
create policy "members visible to project team" on public.project_members
  for select using (public.can_access_project(project_id));
create policy "owner removes members" on public.project_members
  for delete using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- Team members can see each other's names.
create policy "teammates visible" on public.consultants
  for select using (
    exists (select 1 from public.project_members m
            where m.consultant_id = consultants.id and public.can_access_project(m.project_id))
    or exists (select 1 from public.projects p
            where p.owner_id = consultants.id and public.can_access_project(p.id)));

-- Projects: owner has full control; team members can read and update (never delete, never change owner).
drop policy if exists "own projects" on public.projects;
create policy "projects insert by owner" on public.projects
  for insert with check (owner_id = auth.uid());
create policy "projects read by team" on public.projects
  for select using (public.can_access_project(id));
create policy "projects update by team" on public.projects
  for update using (public.can_access_project(id)) with check (public.can_access_project(id));

drop policy if exists "files of own projects" on public.project_files;
create policy "files of team projects" on public.project_files
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "documents of own projects" on public.documents;
create policy "documents of team projects" on public.documents
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "versions of own documents" on public.document_versions;
create policy "versions of team documents" on public.document_versions
  for select using (exists (select 1 from public.documents d where d.id = document_id and public.can_access_project(d.project_id)));

drop policy if exists "fingerprints of own projects" on public.sentence_fingerprints;
create policy "fingerprints of team projects" on public.sentence_fingerprints
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "portal entries of own projects" on public.portal_entries;
create policy "portal entries of team projects" on public.portal_entries
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- Only the owner stays fixed on a project.
create or replace function public.keep_owner() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.owner_id is distinct from old.owner_id then raise exception 'The project owner cannot be changed.'; end if;
  return new;
end $$;
drop trigger if exists projects_keep_owner on public.projects;
create trigger projects_keep_owner before update on public.projects
  for each row execute function public.keep_owner();

-- Letterhead banner and logo, stored in the private bucket under <project id>/.
alter table public.projects
  add column if not exists letterhead_path text,
  add column if not exists logo_path text;

drop policy if exists "own project files read" on storage.objects;
drop policy if exists "own project files write" on storage.objects;
create policy "team project files read" on storage.objects for select
  using (bucket_id = 'project-files' and public.can_access_project(((storage.foldername(name))[1])::uuid));
create policy "team project files write" on storage.objects for insert
  with check (bucket_id = 'project-files' and public.can_access_project(((storage.foldername(name))[1])::uuid));
create policy "team project files replace" on storage.objects for update
  using (bucket_id = 'project-files' and public.can_access_project(((storage.foldername(name))[1])::uuid));
