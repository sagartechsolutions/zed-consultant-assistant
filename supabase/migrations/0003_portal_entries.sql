-- Text the consultant pastes into the ZED portal: one row per requirement per milestone
-- (M1: diagnostic study, action plan, technology intervention; M2/M3: progress status),
-- plus rows for meetings, trainings and final comments.
create table public.portal_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone text not null check (milestone in ('M1','M2','M3')),
  ref text not null,                 -- requirement number like '3.2', or 'meetings'
  parameter_no smallint,             -- null for meeting/training rows
  fields jsonb not null default '{}'::jsonb,
  copied jsonb not null default '{}'::jsonb,   -- field name -> time the consultant copied it
  updated_at timestamptz not null default now(),
  unique (project_id, milestone, ref)
);
create index on public.portal_entries(project_id, milestone);

create trigger portal_entries_touch before update on public.portal_entries
  for each row execute function public.touch_updated_at();

alter table public.portal_entries enable row level security;
create policy "portal entries of own projects" on public.portal_entries
  for all using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- Portal text takes part in the cross-company uniqueness check too.
alter table public.sentence_fingerprints drop constraint sentence_fingerprints_pkey;
alter table public.sentence_fingerprints alter column document_id drop not null;
alter table public.sentence_fingerprints
  add column portal_entry_id uuid references public.portal_entries(id) on delete cascade,
  add constraint fingerprint_source check ((document_id is null) <> (portal_entry_id is null));
create unique index sentence_fingerprints_doc on public.sentence_fingerprints(hash, document_id) where document_id is not null;
create unique index sentence_fingerprints_portal on public.sentence_fingerprints(hash, portal_entry_id) where portal_entry_id is not null;
