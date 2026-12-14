-- Database maintenance only. Never grant this role to API or content-review roles.
create role wordscene_progress_admin nologin noinherit;
grant wordscene_progress_admin to postgres;
revoke truncate, references, trigger on table public.user_progress
  from public, anon, authenticated, service_role;
grant truncate, references, trigger on table public.user_progress
  to wordscene_progress_admin;
do $$
begin
  if exists (
    select from (values ('anon'), ('authenticated'), ('service_role')) r(name)
    where has_table_privilege(r.name, 'public.user_progress', 'TRUNCATE, REFERENCES, TRIGGER')
       or pg_has_role(r.name, 'wordscene_progress_admin', 'MEMBER')
  ) then raise exception 'Unexpected API maintenance privilege'; end if;
end $$;