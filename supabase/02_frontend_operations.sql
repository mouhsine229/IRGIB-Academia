-- Compléments nécessaires aux écrans raccordés. À exécuter après 01_schema_rls.sql.
begin;
alter table public.profiles add column if not exists subject text;
alter table public.profiles add column if not exists email text;
update public.profiles p set email=u.email from auth.users u where u.id=p.id and p.email is null;
create unique index if not exists profiles_email_unique on public.profiles(lower(email)) where email is not null;
alter table public.course_sections add column if not exists note text not null default '';
alter table public.enrollments add column if not exists reading_section integer not null default 0;
create table if not exists public.auth_activation_limits (
 fingerprint text primary key, window_started_at timestamptz not null default now(), attempts integer not null default 0
);
alter table public.auth_activation_limits enable row level security;

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
using(id=(select auth.uid())) with check(id=(select auth.uid()));

create or replace function public.create_profile_from_auth() returns trigger language plpgsql security definer set search_path='' as $$
declare r public.student_registry%rowtype; requested text; bootstrap_email text;
begin
 select b.email into bootstrap_email from public.bootstrap_admins b where lower(b.email)=lower(new.email) and b.used_at is null for update;
 if found then
  update public.bootstrap_admins set used_at=now() where email=bootstrap_email;
  insert into public.profiles(id,role,email,first_name,last_name) values(new.id,'admin',new.email,coalesce(new.raw_user_meta_data->>'first_name',''),coalesce(new.raw_user_meta_data->>'last_name',''));
  return new;
 end if;
 requested:=coalesce(new.raw_app_meta_data->>'role','student');
 if requested='student' then
  select * into r from public.student_registry where matricule=nullif(trim(new.raw_user_meta_data->>'matricule'),'') and active and claimed_by is null for update;
  if not found then raise exception 'Matricule invalide, inactif ou déjà utilisé'; end if;
  insert into public.profiles(id,role,email,matricule,first_name,last_name,class_id) values(new.id,'student',new.email,r.matricule,r.first_name,r.last_name,r.class_id);
  update public.student_registry set claimed_by=new.id where matricule=r.matricule;
 elsif requested='teacher' then
  insert into public.profiles(id,role,email,matricule,first_name,last_name,subject)
  values(new.id,'teacher',new.email,nullif(trim(new.raw_user_meta_data->>'matricule'),''),coalesce(new.raw_user_meta_data->>'first_name',''),coalesce(new.raw_user_meta_data->>'last_name',''),coalesce(new.raw_user_meta_data->>'subject',''));
 elsif requested='admin' then
  insert into public.profiles(id,role,email,first_name,last_name)
  values(new.id,'admin',new.email,coalesce(new.raw_user_meta_data->>'first_name',''),coalesce(new.raw_user_meta_data->>'last_name',''));
 else raise exception 'Rôle non autorisé'; end if;
 return new;
end $$;

-- Seuls les champs de présentation sont modifiables directement depuis l'espace utilisateur.
revoke update on public.profiles from anon, authenticated;
grant update(first_name,last_name,photo_path,subject) on public.profiles to authenticated;

create or replace function public.admin_update_profile(target_id uuid, p_first_name text, p_last_name text, p_class_id uuid, p_subject text, p_is_active boolean)
returns void language plpgsql security definer set search_path='' as $$
declare target_role text; target_matricule text;
begin
 if not public.is_admin() then raise exception 'Accès réservé à l’administration'; end if;
 select role,matricule into target_role,target_matricule from public.profiles where id=target_id for update;
 if not found then raise exception 'Profil introuvable'; end if;
 update public.profiles set first_name=p_first_name,last_name=p_last_name,
   class_id=p_class_id,subject=p_subject,active=p_is_active,updated_at=now()
 where id=target_id;
 if target_role='student' then
  update public.student_registry set first_name=p_first_name,last_name=p_last_name,
   class_id=p_class_id,active=p_is_active where matricule=target_matricule;
 end if;
end $$;
revoke all on function public.admin_update_profile(uuid,text,text,uuid,text,boolean) from public;
grant execute on function public.admin_update_profile(uuid,text,text,uuid,text,boolean) to authenticated;

create or replace function public.consume_activation_attempt(p_fingerprint text)
returns boolean language plpgsql security definer set search_path='' as $$
declare current_attempts integer;
begin
 insert into public.auth_activation_limits(fingerprint,window_started_at,attempts) values(p_fingerprint,now(),1)
 on conflict(fingerprint) do update set
  window_started_at=case when now()-public.auth_activation_limits.window_started_at>interval '15 minutes' then now() else public.auth_activation_limits.window_started_at end,
  attempts=case when now()-public.auth_activation_limits.window_started_at>interval '15 minutes' then 1 else public.auth_activation_limits.attempts+1 end
 returning attempts into current_attempts;
 return current_attempts<=8;
end $$;
revoke all on function public.consume_activation_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_activation_attempt(text) to service_role;

create or replace function public.save_reading_progress(eid uuid, section_position integer, responses jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare course uuid; question_key text; choice_value integer; option_count integer;
begin
 if section_position<0 or jsonb_typeof(responses)<>'object' then raise exception 'Progression invalide'; end if;
 select s.course_id into course from public.enrollments e join public.course_sessions s on s.id=e.session_id
 where e.id=eid and e.student_id=(select auth.uid()) for update of e;
 if course is null then raise exception 'Inscription introuvable'; end if;
 for question_key,choice_value in select key,value::integer from jsonb_each_text(responses) loop
  select jsonb_array_length(q.options) into option_count from public.questions q
  where q.id=question_key::uuid and q.course_id=course and q.purpose='reading_check';
  if option_count is null or choice_value<0 or choice_value>=option_count then raise exception 'Réponse de lecture invalide'; end if;
  insert into public.reading_responses(enrollment_id,question_id,choice) values(eid,question_key::uuid,choice_value)
  on conflict(enrollment_id,question_id) do update set choice=excluded.choice,received_at=now();
 end loop;
 update public.enrollments set reading_section=greatest(reading_section,section_position),status='reading' where id=eid;
end $$;
revoke all on function public.save_reading_progress(uuid,integer,jsonb) from public;
grant execute on function public.save_reading_progress(uuid,integer,jsonb) to authenticated;

create or replace function public.start_essay_attempt(eid uuid)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare e public.enrollments%rowtype; s public.course_sessions%rowtype; due timestamptz;
begin
 select * into e from public.enrollments where id=eid and student_id=(select auth.uid()) for update;
 if not found then raise exception 'Inscription introuvable'; end if;
 if e.submitted_at is not null then raise exception 'Travail déjà remis'; end if;
 select * into s from public.course_sessions where id=e.session_id;
 if not found or s.status not in ('scheduled','open') or now()<s.opens_at or now()>s.closes_at then raise exception 'Session fermée'; end if;
 if not exists(select 1 from public.assignments a where a.course_id=s.course_id and a.status='published') then raise exception 'Travail non disponible'; end if;
 if e.started_at is not null and e.due_at is not null then return e.due_at; end if;
 due:=least(now()+make_interval(mins=>s.duration_minutes),s.closes_at);
 update public.enrollments set status='evaluating',started_at=now(),due_at=due where id=eid;
 return due;
end $$;
revoke all on function public.start_essay_attempt(uuid) from public;
grant execute on function public.start_essay_attempt(uuid) to authenticated;

create or replace function public.submit_essay_attempt(eid uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.enrollments e set status='submitted',submitted_at=now()
 where e.id=eid and e.student_id=(select auth.uid()) and e.status='evaluating' and e.due_at>=now()
 and exists(select 1 from public.assignment_submissions sub join public.assignments a on a.id=sub.assignment_id
   join public.course_sessions s on s.course_id=a.course_id where sub.student_id=e.student_id and s.id=e.session_id);
 if not found then raise exception 'Remise absente, expirée ou déjà finalisée'; end if;
end $$;
revoke all on function public.submit_essay_attempt(uuid) from public;
grant execute on function public.submit_essay_attempt(uuid) to authenticated;

create or replace function public.expire_essay_attempt(eid uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.enrollments set status='expired',submitted_at=now()
 where id=eid and student_id=(select auth.uid()) and status='evaluating' and due_at<now();
 if not found then raise exception 'Échéance non atteinte ou inscription introuvable'; end if;
end $$;
revoke all on function public.expire_essay_attempt(uuid) from public;
grant execute on function public.expire_essay_attempt(uuid) to authenticated;

drop policy if exists submissions_student_insert on public.assignment_submissions;
create policy submissions_student_insert on public.assignment_submissions for insert to authenticated
with check(student_id=(select auth.uid()) and grade is null and feedback is null and graded_by is null and graded_at is null and exists(
 select 1 from public.assignments a join public.course_sessions s on s.course_id=a.course_id
 join public.enrollments e on e.session_id=s.id
 where a.id=assignment_id and a.status='published' and public.student_has_course(a.course_id)
 and e.student_id=(select auth.uid()) and e.status='evaluating' and e.due_at>=now()
));
commit;
