# Corriger l'acces de lecture des routes serveur

La route publique de verification par matricule atteint Supabase mais Postgres renvoie `42501: permission denied for table student_registry`. Cela indique un droit SQL manquant; les politiques RLS restent activees.

## Appliquer le correctif

1. Ouvre le [Dashboard Supabase](https://supabase.com/dashboard), choisis `trzwhyobieolreglstky`, puis **SQL Editor** > **New query**.
2. Dans l'Explorateur Windows, ouvre `C:\Users\ADMIN\Documents\Codex\2026-12-22\tu-disposes-maintenant-du-cahier-directeur\supabase`.
3. Ouvre `03_service_role_reads.sql`, copie tout le contenu et colle-le dans SQL Editor.
4. Clique **Run**. Le resultat attendu est **Success. No rows returned**.

Le correctif accorde seulement `SELECT` sur `student_registry` et `profiles` au role serveur `service_role`. Il ne desactive pas RLS, ne change aucune policy et ne donne aucun droit au navigateur. La cle secrete reste dans les variables Vercel, jamais dans le SQL ni le depot.

Apres la reussite du SQL, reviens ici et indique **SQL 03 execute**. Je retesterai aussitot le refus d'un matricule fictif.
