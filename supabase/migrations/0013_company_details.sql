-- Company details: real lists the consultant enters once per MSME (scope, organisation chart,
-- machines, instruments, products, process flow, plant areas, materials, customers, utilities,
-- waste, safety equipment, licences). Every document and the M1 text are written from them.
-- One row per MSME and section; the section's rows live in `data` (an array, or an object for
-- the scope). Employees stay in their own table.

create table if not exists public.company_details (
  project_id uuid not null references public.projects(id) on delete cascade,
  section text not null check (section ~ '^[a-z_]{2,24}$'),
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.consultants(id) on delete set null,
  primary key (project_id, section)
);

alter table public.company_details enable row level security;

drop policy if exists "company details of team projects" on public.company_details;
create policy "company details of team projects" on public.company_details for all
  using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

drop trigger if exists company_details_touch on public.company_details;
create trigger company_details_touch before update on public.company_details
  for each row execute function public.touch_updated_at();

grant select, insert, update, delete on public.company_details to authenticated;
