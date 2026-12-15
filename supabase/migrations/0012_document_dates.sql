-- Editable document control values (issue date, revision number and date, document number).
-- documents.control holds the values a person typed for one document; projects.doc_dates holds
-- the issue date chosen for a whole milestone ({"M2": "2027-01-10"}). Both stay editable after a
-- document is finalized: protect_documents only locks content, title, style and letterhead.
alter table public.documents add column if not exists control jsonb not null default '{}'::jsonb;
alter table public.projects add column if not exists doc_dates jsonb not null default '{}'::jsonb;

-- Set (or clear, with null) the issue date of every live document of one milestone of one MSME.
-- Runs with the caller's rights, so row level security decides who may do it.
create or replace function public.set_milestone_issue_date(p_project uuid, p_milestone text, p_date text)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare n integer;
begin
  if p_milestone not in ('M1', 'M2', 'M3') then
    raise exception 'Unknown milestone %', p_milestone;
  end if;
  if p_date is not null and (p_date !~ '^\d{4}-\d{2}-\d{2}$' or p_date::date is null) then
    raise exception 'Use a date like 2027-01-31.';
  end if;
  update public.projects
     set doc_dates = case when p_date is null then doc_dates - p_milestone
                          else doc_dates || jsonb_build_object(p_milestone, p_date) end
   where id = p_project;
  if not found then
    raise exception 'MSME not found or not yours.';
  end if;
  update public.documents
     set control = control - 'issueDate'
   where project_id = p_project and milestone = p_milestone and status <> 'archived' and control ? 'issueDate';
  select count(*) into n from public.documents
   where project_id = p_project and milestone = p_milestone and status <> 'archived';
  return n;
end $$;

revoke all on function public.set_milestone_issue_date(uuid, text, text) from public, anon;
grant execute on function public.set_milestone_issue_date(uuid, text, text) to authenticated;
