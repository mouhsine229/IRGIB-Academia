-- Fix admin/teacher login profile reads.
-- The legacy `profile_select` policy referenced course_classes from within
-- profiles RLS. Authenticated users lack direct SELECT on that table, so
-- PostgREST returned 403 before the self/admin policy could allow the row.
begin;

grant select on table public.profiles to authenticated;

drop policy if exists profile_select on public.profiles;
drop policy if exists profiles_select_self_or_admin on public.profiles;

create policy profiles_select_self_or_admin
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
  );

commit;
