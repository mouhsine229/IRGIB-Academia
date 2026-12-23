-- Routes serveur: acces en lecture minimal, sans changer RLS.
-- Ce role n'est utilisable qu'avec la cle secrete cote serveur.
begin;
grant select on table public.student_registry to service_role;
grant select on table public.profiles to service_role;
commit;
