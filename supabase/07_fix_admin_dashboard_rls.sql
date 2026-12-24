
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_sessions s
    where s.id = p_session_id
      and s.teacher_id = (select auth.uid())
  );
$$;

create or replace function public.student_has_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.session_classes sc
    join public.profiles p on p.class_id = sc.class_id
    where sc.session_id = p_session_id
      and p.id = (select auth.uid())
      and p.role = 'student'
      and p.active
  );
$$;

revoke all on function public.teaches_session(uuid) from public;
revoke all on function public.student_has_session(uuid) from public;
grant execute on function public.teaches_session(uuid) to authenticated;
grant execute on function public.student_has_session(uuid) to authenticated;

drop policy if exists sessions_select on public.course_sessions;
create policy sessions_select
  on public.course_sessions
  for select
  to authenticated
  using (
    (select public.is_admin())
    or teacher_id = (select auth.uid())
    or (select public.student_has_session(id))
  );

drop policy if exists session_classes_select on public.session_classes;
create policy session_classes_select
  on public.session_classes
  for select
  to authenticated
  using (
    (select public.is_admin())
    or (select public.teaches_session(session_id))
    or (select public.student_has_session(session_id))
  );

drop policy if exists session_classes_staff_write on public.session_classes;
create policy session_classes_staff_write
  on public.session_classes
  for all
  to authenticated
  using (
    (select public.is_admin())
    or (select public.teaches_session(session_id))
  )
  with check (
    (select public.is_admin())
    or (select public.teaches_session(session_id))
  );

drop policy if exists enrollment_select on public.enrollments;
create policy enrollment_select
  on public.enrollments
  for select
  to authenticated
  using (
    student_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.teaches_session(session_id))
  );

commit;
