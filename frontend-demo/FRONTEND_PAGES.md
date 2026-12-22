# Pages de démonstration

## Entrées communes

- `/` — première connexion par matricule
- `/connexion`
- `/mot-de-passe/changer`
- `/rejoindre/[token]`

## Administration

- `/admin`
- `/admin/cours`, `/admin/cours/nouveau`, `/admin/cours/[id]`, `/admin/cours/[id]/modifier`
- `/admin/sessions`, `/admin/sessions/[id]` — suivi des cours
- `/admin/classes`, `/admin/classes/[id]`
- `/admin/etudiants`, `/admin/enseignants`, `/admin/personnes/[id]`
- `/admin/resultats`, `/admin/notifications`, `/admin/profil`

Les anciennes routes d’affectation et de création de session redirigent vers les cours.

## Enseignant

- `/enseignant`, `/enseignant/mes-cours`, `/enseignant/mes-cours/[id]`
- `/enseignant/mes-sessions`, `/enseignant/sessions/[id]`, `/enseignant/sessions/[id]/etudiants`
- `/enseignant/etudiants`, `/enseignant/resultats`, `/enseignant/notifications`, `/enseignant/profil`

Les anciennes routes d’affectation redirigent vers les cours attribués.

## Étudiant

- `/etudiant`, `/etudiant/mes-cours`, `/etudiant/bibliotheque`
- `/etudiant/session/[id]`, `/etudiant/session/[id]/evaluation`
- `/etudiant/resultats`, `/etudiant/notifications`, `/etudiant/profil`
