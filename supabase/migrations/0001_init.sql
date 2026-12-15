-- ZED Consultant Assistant: initial schema
-- Rules enforced in the database (not only in the UI):
--   * a finalized document can never be deleted or have its content changed
--   * drafts are never hard-deleted by the app; "delete" moves them to the archive
--   * every change to a document's content is kept in document_versions

create extension if not exists pgcrypto;

-- Consultants (one row per signed-in user)
create table public.consultants (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  organisation text not null default '',
  -- the consultant's personal writing preferences, reused in prompts
  writing_profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- One project per MSME
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.consultants(id),
  msme_name text not null,
  udyam_number text,
  zed_id text,
  enterprise_size text check (enterprise_size in ('micro','small','medium')),
  target_level text not null default 'silver' check (target_level in ('silver','gold')),
  address text,
  contact_person text,
  contact_phone text,
  contact_email text,
  -- data pulled from AE ZED, kept as-is for reference
  ae_zed_record jsonb,
  -- company profile as compact structured data (products, processes, machines, team...)
  profile jsonb not null default '{}'::jsonb,
  -- raw notes the profile came from (typed text, voice transcripts, uploaded profile text)
  profile_sources jsonb not null default '[]'::jsonb,
  -- AI's summary of its understanding, and whether the consultant confirmed it
  understanding text,
  understanding_confirmed_at timestamptz,
  -- default document settings for this MSME
  default_style text not null default 'classic',
  letterhead boolean not null default true,
  default_length text not null default 'standard' check (default_length in ('short','standard','detailed')),
  writing_tone text not null default 'formal',
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Uploaded files (company profile PDFs, photos, letterheads, logos)
create table public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  storage_path text not null,
  file_name text not null,
  kind text not null default 'reference' check (kind in ('profile','reference','letterhead','logo','evidence')),
  extracted_text text,
  created_at timestamptz not null default now()
);

-- Documents
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  doc_type text not null,            -- id from src/lib/zed/catalogue.ts
  milestone text not null check (milestone in ('M1','M2','M3')),
  parameter text,                    -- parameter id, null for milestone-level documents
  title text not null,
  status text not null default 'draft' check (status in ('draft','final','archived')),
  archive_label text,                -- 'Deleted draft', 'Deactivated', 'Superseded'
  style text,                        -- null = use project default
  letterhead boolean,                -- null = use project default
  length text,
  content jsonb not null default '{}'::jsonb,   -- structured blocks (see src/lib/zed/types.ts)
  version int not null default 1,
  finalized_at timestamptz,
  finalized_by uuid references public.consultants(id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.documents(project_id, milestone, parameter);

create table public.document_versions (
  id bigserial primary key,
  document_id uuid not null references public.documents(id) on delete restrict,
  version int not null,
  content jsonb not null,
  note text,
  created_at timestamptz not null default now()
);

-- Sentence fingerprints for the cross-company uniqueness check
create table public.sentence_fingerprints (
  hash bigint not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  primary key (hash, document_id)
);
create index on public.sentence_fingerprints(hash);

-- Token usage per project, so the cost of each MSME is visible
create table public.ai_usage (
  id bigserial primary key,
  project_id uuid references public.projects(id) on delete set null,
  consultant_id uuid references public.consultants(id),
  task text not null,
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cache_write_tokens int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Protection rules ----------

create or replace function public.protect_documents() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Documents cannot be deleted. Drafts are moved to the archive instead.';
  end if;

  if old.finalized_at is not null then
    -- once finalized, content is frozen forever; it may only be archived (deactivated) with a label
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

create trigger documents_protect
  before update or delete on public.documents
  for each row execute function public.protect_documents();

create or replace function public.block_delete() returns trigger
language plpgsql as $$
begin
  raise exception '% rows cannot be deleted. Archive them instead.', tg_table_name;
end $$;

create trigger projects_no_delete before delete on public.projects
  for each row execute function public.block_delete();
create trigger versions_no_delete before delete on public.document_versions
  for each row execute function public.block_delete();

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- Create the consultant row on sign-up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.consultants(id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row level security ----------
-- Each consultant sees only their own projects. (Team sharing comes in phase 3.)

alter table public.consultants enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.sentence_fingerprints enable row level security;
alter table public.ai_usage enable row level security;

create policy "own profile" on public.consultants
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy "own projects" on public.projects
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "files of own projects" on public.project_files
  for all using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

create policy "documents of own projects" on public.documents
  for all using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

create policy "versions of own documents" on public.document_versions
  for select using (exists (
    select 1 from public.documents d join public.projects p on p.id = d.project_id
    where d.id = document_id and p.owner_id = auth.uid()));

-- Fingerprints are compared across ALL companies of the consultant (that is the point),
-- but only hashes are visible, never text.
create policy "fingerprints of own projects" on public.sentence_fingerprints
  for all using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

create policy "own usage" on public.ai_usage
  for select using (consultant_id = auth.uid());
create policy "insert own usage" on public.ai_usage
  for insert with check (consultant_id = auth.uid());

-- Storage bucket for uploads (private)
insert into storage.buckets (id, name, public) values ('project-files', 'project-files', false)
  on conflict (id) do nothing;

create policy "own project files read" on storage.objects for select
  using (bucket_id = 'project-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own project files write" on storage.objects for insert
  with check (bucket_id = 'project-files' and (storage.foldername(name))[1] = auth.uid()::text);
