-- Document number layout per project, e.g. '{PREFIX}/{PP}/{CODE}/{REF}' -> SE/03/HIRA/3.2.1
alter table public.projects add column if not exists doc_no_pattern text not null default '{PREFIX}/{PP}/{CODE}/{REF}';
-- Documents made once per machine, process or area keep the item they are for.
alter table public.documents add column if not exists subject text;
