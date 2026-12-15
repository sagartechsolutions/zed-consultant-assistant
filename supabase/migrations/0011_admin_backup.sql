-- Admin backup: read every app table, page by page, as JSON.
-- Only an active admin can call it. Login passwords live in the auth schema and are never included.

create or replace function public.admin_backup_tables() returns text[]
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then
    array(select table_name::text from information_schema.tables
          where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> 'pending_logins'
          order by table_name)
  else '{}'::text[] end;
$$;

create or replace function public.admin_backup_rows(tbl text, page int default 0, page_size int default 500)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can download a backup.';
  end if;
  if not (tbl = any(public.admin_backup_tables())) then
    raise exception 'Unknown table %', tbl;
  end if;
  page_size := least(greatest(page_size, 1), 2000);
  execute format(
    'select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from public.%I order by 1 offset %s limit %s) t',
    tbl, greatest(page, 0) * page_size, page_size)
  into result;
  return result;
end $$;

revoke all on function public.admin_backup_tables() from public, anon;
revoke all on function public.admin_backup_rows(text, int, int) from public, anon;
grant execute on function public.admin_backup_tables() to authenticated;
grant execute on function public.admin_backup_rows(text, int, int) to authenticated;
