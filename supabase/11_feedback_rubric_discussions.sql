-- Additive workflow extension. Apply only after confirming the target project.
-- Does not drop tables, reset schemas, or disable RLS.
begin;

alter table public.assignment_submissions
  add column if not exists rubric_scores jsonb not null default '{}'::jsonb;
alter table public.course_resources
  add column if not exists transcript text,
  add column if not exists chapters jsonb not null default '[]'::jsonb;

create table if not exists public.irgib_sensitive_audit (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name text not null,
  record_id text not null,
  occurred_at timestamptz not null default now()
);
alter table public.irgib_sensitive_audit enable row level security;
revoke all on public.irgib_sensitive_audit from anon, authenticated;
grant select on public.irgib_sensitive_audit to authenticated;
drop policy if exists irgib_sensitive_audit_admin_read on public.irgib_sensitive_audit;
create policy irgib_sensitive_audit_admin_read on public.irgib_sensitive_audit for select to authenticated
using ((select public.is_admin()));

create or replace function public.record_sensitive_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_record_id text;
begin
  if tg_op = 'DELETE' then
    v_record_id := coalesce(to_jsonb(old) ->> 'id', to_jsonb(old) ->> 'matricule', 'unknown');
  else
    v_record_id := coalesce(to_jsonb(new) ->> 'id', to_jsonb(new) ->> 'matricule', 'unknown');
  end if;
  insert into public.irgib_sensitive_audit(actor_id, action, table_name, record_id)
  values ((select auth.uid()), tg_op, tg_table_name, v_record_id);
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;
revoke all on function public.record_sensitive_change() from public, anon, authenticated;
do $$
declare v_table text;
begin
  foreach v_table in array array['profiles','student_registry','courses','course_sessions','assignments','assignment_submissions'] loop
    execute format('drop trigger if exists irgib_audit_sensitive_change on public.%I', v_table);
    execute format('create trigger irgib_audit_sensitive_change after insert or update or delete on public.%I for each row execute function public.record_sensitive_change()', v_table);
  end loop;
end $$;

create or replace function public.grade_assignment_submission(
  p_submission_id uuid,
  p_rubric_scores jsonb,
  p_feedback text default ''
) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_teacher uuid; v_score numeric; v_key text; v_value numeric;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if p_rubric_scores is null or jsonb_typeof(p_rubric_scores) <> 'object' then raise exception 'Barème invalide'; end if;
  if length(coalesce(p_feedback, '')) > 5000 then raise exception 'Commentaire trop long'; end if;
  for v_key in select jsonb_object_keys(p_rubric_scores) loop
    if v_key not in ('subject_mastery', 'methodology', 'clarity', 'sources') then raise exception 'Critère de barème inconnu'; end if;
    begin v_value := (p_rubric_scores ->> v_key)::numeric;
    exception when others then raise exception 'Note de critère invalide'; end;
    if v_value < 0 or v_value > 5 then raise exception 'Chaque critère doit être noté de 0 à 5'; end if;
  end loop;
  if (select count(*) from jsonb_object_keys(p_rubric_scores)) <> 4 then raise exception 'Les quatre critères sont requis'; end if;
  select a.teacher_id into v_teacher
  from public.assignment_submissions sub join public.assignments a on a.id = sub.assignment_id
  where sub.id = p_submission_id;
  if not found then raise exception 'Travail introuvable'; end if;
  if not public.is_admin() and v_teacher <> auth.uid() then raise exception 'Accès interdit'; end if;
  v_score := round((select sum((value #>> '{}')::numeric) from jsonb_each(p_rubric_scores)), 2);
  update public.assignment_submissions
  set rubric_scores = p_rubric_scores, grade = v_score, feedback = coalesce(p_feedback, ''), graded_by = auth.uid(), graded_at = now()
  where id = p_submission_id;
  update public.enrollments e set score = v_score
  from public.assignments a, public.course_sessions s
  where a.id = (select assignment_id from public.assignment_submissions where id = p_submission_id)
    and s.course_id = a.course_id and e.session_id = s.id
    and e.student_id = (select student_id from public.assignment_submissions where id = p_submission_id);
  return v_score;
end $$;
revoke all on function public.grade_assignment_submission(uuid, jsonb, text) from public, anon;
grant execute on function public.grade_assignment_submission(uuid, jsonb, text) to authenticated;

create table if not exists public.course_discussion_posts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.course_discussion_posts(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists course_discussion_posts_course_created_idx on public.course_discussion_posts(course_id, created_at desc);
alter table public.course_discussion_posts enable row level security;
revoke all on public.course_discussion_posts from anon;
grant select, insert, update, delete on public.course_discussion_posts to authenticated;
drop policy if exists course_discussion_read_access on public.course_discussion_posts;
create policy course_discussion_read_access on public.course_discussion_posts for select to authenticated
using (public.is_admin() or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid())) or public.student_has_course(course_id));
drop policy if exists course_discussion_insert_access on public.course_discussion_posts;
create policy course_discussion_insert_access on public.course_discussion_posts for insert to authenticated
with check (author_id = (select auth.uid()) and (public.is_admin() or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid())) or public.student_has_course(course_id)));
drop policy if exists course_discussion_edit_own on public.course_discussion_posts;
create policy course_discussion_edit_own on public.course_discussion_posts for update to authenticated
using ((author_id = (select auth.uid()) or public.is_admin()) and (public.is_admin() or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid())) or public.student_has_course(course_id)))
with check ((author_id = (select auth.uid()) or public.is_admin()) and (public.is_admin() or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid())) or public.student_has_course(course_id)));
drop policy if exists course_discussion_delete_own on public.course_discussion_posts;
create policy course_discussion_delete_own on public.course_discussion_posts for delete to authenticated
using ((author_id = (select auth.uid()) or public.is_admin()) and (public.is_admin() or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid())) or public.student_has_course(course_id)));
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'course_discussion_posts') then
    alter publication supabase_realtime add table public.course_discussion_posts;
  end if;
end $$;
commit;
