begin;
set local role anon;
do $$begin
  if (select count(*) from public.venue_directory) <> 21 then raise exception 'directory row count'; end if;
  if (select count(latitude) from public.venue_directory) <> 16 then raise exception 'coordinate count'; end if;
  if has_table_privilege('anon','public.venue_directory','INSERT') or
     has_table_privilege('authenticated','public.venue_directory','UPDATE') or
     has_table_privilege('authenticated','public.venue_directory','DELETE')
     then raise exception 'directory write privilege'; end if;
end$$;
reset role;
rollback;
