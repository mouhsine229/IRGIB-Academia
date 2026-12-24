-- Corrige la création des enseignants via Supabase Auth.
-- À exécuter une fois après les scripts 02 et 04.
-- Supabase peut insérer auth.users avant d'écrire app_metadata. Dans ce cas,
-- le trigger ne doit pas classer un nouvel enseignant comme étudiant.
begin;

create or replace function public.create_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.student_registry%rowtype;
  requested text;
  bootstrap_email text;
begin
  requested := coalesce(new.raw_app_meta_data->>'role', 'student');

  if tg_op = 'UPDATE' then
    -- app_metadata is written by the trusted Auth Admin API after the initial
    -- auth.users insert. Only that server-controlled role may provision staff.
    if old.raw_app_meta_data->>'role' is distinct from new.raw_app_meta_data->>'role'
       and new.raw_app_meta_data->>'role' = 'teacher' then
      insert into public.profiles(id, role, email, matricule, first_name, last_name, subject)
      values (
        new.id, 'teacher', new.email,
        nullif(trim(new.raw_user_meta_data->>'matricule'), ''),
        coalesce(new.raw_user_meta_data->>'first_name', ''),
        coalesce(new.raw_user_meta_data->>'last_name', ''),
        coalesce(new.raw_user_meta_data->>'subject', '')
      )
      on conflict (id) do nothing;
    end if;
    return new;
  end if;

  select b.email into bootstrap_email
    from public.bootstrap_admins b
   where lower(b.email) = lower(new.email) and b.used_at is null
   for update;
  if found then
    update public.bootstrap_admins set used_at = now() where email = bootstrap_email;
    insert into public.profiles(id, role, email, first_name, last_name)
    values (new.id, 'admin', new.email,
      coalesce(new.raw_user_meta_data->>'first_name', ''),
      coalesce(new.raw_user_meta_data->>'last_name', ''));
    return new;
  end if;

  if requested = 'student' then
    select * into r
      from public.student_registry
     where matricule = nullif(trim(new.raw_user_meta_data->>'matricule'), '')
       and active and claimed_by is null
     for update;
    -- A teacher's Auth user can be inserted before Supabase writes its
    -- app_metadata. Leave it unprovisioned here; the UPDATE trigger below
    -- creates the teacher profile after the trusted role is written.
    if not found then return new; end if;
    insert into public.profiles(id, role, email, matricule, first_name, last_name, class_id)
    values (new.id, 'student', new.email, r.matricule, r.first_name, r.last_name, r.class_id);
    update public.student_registry set claimed_by = new.id where matricule = r.matricule;
  elsif requested = 'teacher' then
    insert into public.profiles(id, role, email, matricule, first_name, last_name, subject)
    values (new.id, 'teacher', new.email,
      nullif(trim(new.raw_user_meta_data->>'matricule'), ''),
      coalesce(new.raw_user_meta_data->>'first_name', ''),
      coalesce(new.raw_user_meta_data->>'last_name', ''),
      coalesce(new.raw_user_meta_data->>'subject', ''));
  elsif requested = 'admin' then
    insert into public.profiles(id, role, email, first_name, last_name)
    values (new.id, 'admin', new.email,
      coalesce(new.raw_user_meta_data->>'first_name', ''),
      coalesce(new.raw_user_meta_data->>'last_name', ''));
  else
    raise exception 'Rôle non autorisé';
  end if;
  return new;
end;
$$;

-- Replace every existing trigger that calls this function, regardless of its
-- old name, then install one insert trigger and one trusted metadata trigger.
do $$
declare existing_trigger record;
begin
  for existing_trigger in
    select t.tgname
      from pg_trigger t
     where t.tgrelid = 'auth.users'::regclass
       and t.tgfoid = 'public.create_profile_from_auth()'::regprocedure
       and not t.tgisinternal
  loop
    execute format('drop trigger %I on auth.users', existing_trigger.tgname);
  end loop;
end;
$$;

create trigger irgib_profile_after_auth_insert
after insert on auth.users
for each row execute function public.create_profile_from_auth();

create trigger irgib_profile_after_auth_metadata_update
after update of raw_app_meta_data on auth.users
for each row execute function public.create_profile_from_auth();

commit;
