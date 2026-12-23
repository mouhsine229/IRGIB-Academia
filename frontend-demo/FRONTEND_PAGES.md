# Parcours et adresses d’accès

## Accès publics directs

- `/` — première inscription étudiante par matricule.
- `/connexion` — redirection vers `/etudiant` pour compatibilité des anciens liens; aucune page ni liste des espaces.
- `/admin` — connexion et espace administration. L’administration s’identifie par son e-mail institutionnel.
- `/enseignant` — connexion et espace enseignant. L’identifiant est généré par l’administration.
- `/enseignant/activation` — première activation du compte enseignant et définition de son mot de passe personnel.
- `/etudiant` — connexion et espace étudiant.
- `/rejoindre/[token]` — ouverture d’un lien de cours; les étudiants sont renvoyés vers leur connexion ou inscription.

## Administration

- `/admin`
- `/admin/cours`, `/admin/cours/nouveau`, `/admin/cours/[id]`, `/admin/cours/[id]/modifier`
- `/admin/sessions`, `/admin/sessions/[id]`
- `/admin/classes`, `/admin/classes/[id]`
- `/admin/etudiants`, `/admin/enseignants`, `/admin/personnes/[id]`
- `/admin/resultats`, `/admin/notifications`, `/admin/profil`

## Enseignant

- `/enseignant`
- `/enseignant/mes-cours`, `/enseignant/mes-cours/[id]`
- `/enseignant/mes-sessions`, `/enseignant/sessions/[id]`, `/enseignant/sessions/[id]/etudiants`
- `/enseignant/etudiants`, `/enseignant/resultats`, `/enseignant/notifications`, `/enseignant/profil`

## Étudiant

- `/etudiant`, `/etudiant/mes-cours`, `/etudiant/bibliotheque`
- `/etudiant/session/[id]`, `/etudiant/session/[id]/evaluation`
- `/etudiant/resultats`, `/etudiant/notifications`, `/etudiant/profil`
