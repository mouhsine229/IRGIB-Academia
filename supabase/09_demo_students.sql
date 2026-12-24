-- Jeu de données de démonstration : dix étudiants fictifs, sans comptes Auth.
-- Les matricules TEST permettent leur activation via le parcours étudiant.
-- Relançable : seuls ces matricules TEST sont mis à jour.
begin;

do $$
declare
  missing_classes text[];
begin
  with seed(matricule, first_name, last_name, program_name, cycle, year_level) as (
    values
      ('TEST-IRGIB-2027-001', 'Jean-Marc', 'Kossou', 'Administration des affaires', 'Licence', 1),
      ('TEST-IRGIB-2027-002', 'Mariam', 'Adandé', 'Administration des affaires', 'Licence', 1),
      ('TEST-IRGIB-2027-003', 'Ariane', 'Tchibozo', 'Ingénierie juridique', 'Master', 1),
      ('TEST-IRGIB-2027-004', 'Fabrice', 'Zinsou', 'Génie informatique et télécom', 'Licence', 2),
      ('TEST-IRGIB-2027-005', 'Chanceline', 'Hounkpe', 'Génie des procédés d’expertises et analyses', 'Master', 1),
      ('TEST-IRGIB-2027-006', 'Rachidou', 'Boco', 'Biologie médicale', 'Licence', 3),
      ('TEST-IRGIB-2027-007', 'Grâce', 'Agon', 'Hygiène, nutrition, santé et environnement', 'Licence', 1),
      ('TEST-IRGIB-2027-008', 'Serge', 'Dossou', 'Procédés de fabrication et maintenance des équipements industriels', 'Master', 2),
      ('TEST-IRGIB-2027-009', 'Mireille', 'Hounsa', 'Génie des procédés de productions industrielles', 'Master', 1),
      ('TEST-IRGIB-2027-010', 'Daniel', 'Kouassi', 'Administration des affaires', 'Licence', 3)
  )
  select array_agg(s.matricule order by s.matricule)
    into missing_classes
    from seed s
    left join public.academic_programs p on lower(trim(p.name)) = lower(trim(s.program_name))
    left join public.academic_classes c
      on c.program_id = p.id and c.cycle = s.cycle and c.year_level = s.year_level
   where c.id is null;

  if missing_classes is not null then
    raise exception 'Classes introuvables pour les matricules de test : %', array_to_string(missing_classes, ', ');
  end if;

  with seed(matricule, first_name, last_name, program_name, cycle, year_level) as (
    values
      ('TEST-IRGIB-2027-001', 'Jean-Marc', 'Kossou', 'Administration des affaires', 'Licence', 1),
      ('TEST-IRGIB-2027-002', 'Mariam', 'Adandé', 'Administration des affaires', 'Licence', 1),
      ('TEST-IRGIB-2027-003', 'Ariane', 'Tchibozo', 'Ingénierie juridique', 'Master', 1),
      ('TEST-IRGIB-2027-004', 'Fabrice', 'Zinsou', 'Génie informatique et télécom', 'Licence', 2),
      ('TEST-IRGIB-2027-005', 'Chanceline', 'Hounkpe', 'Génie des procédés d’expertises et analyses', 'Master', 1),
      ('TEST-IRGIB-2027-006', 'Rachidou', 'Boco', 'Biologie médicale', 'Licence', 3),
      ('TEST-IRGIB-2027-007', 'Grâce', 'Agon', 'Hygiène, nutrition, santé et environnement', 'Licence', 1),
      ('TEST-IRGIB-2027-008', 'Serge', 'Dossou', 'Procédés de fabrication et maintenance des équipements industriels', 'Master', 2),
      ('TEST-IRGIB-2027-009', 'Mireille', 'Hounsa', 'Génie des procédés de productions industrielles', 'Master', 1),
      ('TEST-IRGIB-2027-010', 'Daniel', 'Kouassi', 'Administration des affaires', 'Licence', 3)
  )
  insert into public.student_registry(matricule, class_id, first_name, last_name, active)
  select s.matricule, c.id, s.first_name, s.last_name, true
    from seed s
    join public.academic_programs p on lower(trim(p.name)) = lower(trim(s.program_name))
    join public.academic_classes c
      on c.program_id = p.id and c.cycle = s.cycle and c.year_level = s.year_level
  on conflict (matricule) do update
    set class_id = excluded.class_id,
        first_name = excluded.first_name,
        last_name = excluded.last_name,
        active = true;
end;
$$;

commit;

-- Vérification après exécution :
-- select matricule, first_name, last_name, class_id, active, claimed_by
-- from public.student_registry
-- where matricule like 'TEST-IRGIB-2027-%'
-- order by matricule;
