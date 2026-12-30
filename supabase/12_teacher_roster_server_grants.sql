-- Narrow server-side read access for the teacher roster endpoint.
-- RLS remains enabled. The browser never receives the service-role key.
begin;

do $$
declare
  v_table text;
  v_rls_enabled boolean;
begin
  foreach v_table in array array['profiles', 'student_registry', 'course_sessions', 'enrollments'] loop
    select c.relrowsecurity into v_rls_enabled
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = v_table;
    if v_rls_enabled is distinct from true then
      raise exception 'RLS doit rester active sur public.% avant la migration du roster enseignant.', v_table;
    end if;
  end loop;
end $$;

grant select on table
  public.profiles,
  public.student_registry,
  public.course_sessions,
  public.enrollments
to service_role;

commit;
