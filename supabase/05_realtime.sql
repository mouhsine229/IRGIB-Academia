-- Publication temps réel des tables nécessaires aux écrans connectés.
-- À exécuter après 02_frontend_operations.sql et 04_teacher_activation.sql.
-- Cette migration est idempotente et ne modifie ni les lignes ni les politiques RLS.
begin;
do $$
declare
  table_name text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise exception 'La publication Supabase supabase_realtime est introuvable.';
  end if;

  foreach table_name in array array[
    'profiles', 'student_registry', 'academic_programs', 'academic_classes', 'courses', 'course_classes',
    'course_sections', 'course_resources', 'questions', 'question_keys', 'course_sessions', 'session_classes',
    'enrollments', 'attempts', 'attempt_answers', 'reading_responses', 'assignments',
    'assignment_submissions', 'notifications'
  ] loop
    if to_regclass(format('public.%I', table_name)) is null then
      raise exception 'Table publique requise absente : %', table_name;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end $$;
commit;
