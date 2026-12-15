-- Sector (NIC 2008 division) drives sector-specific guidance in generated documents.
-- doc_prefix overrides the automatic company prefix in document numbers (e.g. "SE" in SE/2.1.1/SOP).
alter table public.projects
  add column if not exists nic_division smallint check (nic_division between 1 and 99),
  add column if not exists doc_prefix text check (doc_prefix is null or length(doc_prefix) between 1 and 8);
