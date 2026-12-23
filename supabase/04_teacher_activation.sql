-- Première activation sécurisée des comptes enseignants.
-- À exécuter après 02_frontend_operations.sql et 03_service_role_reads.sql.
begin;

alter table public.profiles
  add column if not exists teacher_activated_at timestamptz;

create unique index if not exists profiles_teacher_matricule_unique
  on public.profiles (upper(matricule))
  where role = 'teacher' and matricule ~* '^ENS-[0-9A-F]{16}$';

create or replace function public.claim_teacher_activation(p_matricule text)
returns table(teacher_user_id uuid, teacher_email text, claim_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  update public.profiles p
     set teacher_activated_at = clock_timestamp(), updated_at = clock_timestamp()
   where upper(p.matricule) = upper(trim(p_matricule))
     and p.role = 'teacher'
     and p.active = true
     and p.teacher_activated_at is null
  returning p.id, p.email, p.teacher_activated_at;
end;
$$;

create or replace function public.release_teacher_activation(p_user_id uuid, p_claim_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set teacher_activated_at = null, updated_at = clock_timestamp()
   where id = p_user_id
     and role = 'teacher'
     and teacher_activated_at = p_claim_at;
end;
$$;

revoke all on function public.claim_teacher_activation(text) from public, anon, authenticated;
revoke all on function public.release_teacher_activation(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.claim_teacher_activation(text) to service_role;
grant execute on function public.release_teacher_activation(uuid, timestamptz) to service_role;

commit;
