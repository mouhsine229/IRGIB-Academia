-- Restaure les écritures du parcours de publication des cours pour les admins.
-- RLS reste active : la politique n'accorde ces opérations qu'à public.is_admin().
begin;

do $$
declare
  table_name text;
  course_tables text[] := array[
    'courses',
    'course_classes',
    'course_sections',
    'course_resources',
    'questions',
    'question_keys',
    'course_sessions',
    'session_classes',
    'enrollments',
    'assignments',
    'notifications'
  ];
begin
  foreach table_name in array course_tables loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', table_name);
    execute format('drop policy if exists %I on public.%I', 'irgib_admin_manage_' || table_name, table_name);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      'irgib_admin_manage_' || table_name,
      table_name
    );
  end loop;
end;
$$;

commit;

-- Vérification :
-- select schemaname, tablename, policyname, cmd
-- from pg_policies
-- where schemaname = 'public' and policyname like 'irgib_admin_manage_%'
-- order by tablename;
