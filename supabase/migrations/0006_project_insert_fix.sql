-- A new project must be readable by its owner in the same statement (INSERT ... RETURNING),
-- before can_access_project() can see the new row.
drop policy if exists "projects read by team" on public.projects;
create policy "projects read by team" on public.projects
  for select using (owner_id = auth.uid() or public.can_access_project(id));
drop policy if exists "projects update by team" on public.projects;
create policy "projects update by team" on public.projects
  for update using (owner_id = auth.uid() or public.can_access_project(id))
  with check (owner_id = auth.uid() or public.can_access_project(id));
