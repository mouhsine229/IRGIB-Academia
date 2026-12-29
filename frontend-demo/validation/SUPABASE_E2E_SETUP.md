# Préparer les tests métier Supabase en local

## État constaté

- Docker Desktop et Supabase CLI ne sont pas installés ou accessibles depuis le terminal utilisé pour cette validation.
- Aucun `.env.local` n’est présent.
- Le dépôt ne contient pas le schéma initial ni ses politiques RLS. `supabase/README.md` indique explicitement que ce socle a été appliqué manuellement au projet institutionnel et que son SQL source n’est pas dans ce dépôt.
- Les fichiers `supabase/02_*.sql` à `supabase/10_*.sql` sont des correctifs incrémentaux, pas une base autonome de migrations Supabase. Ils ne permettent pas de démarrer une instance locale fidèle.

Pour ces raisons, aucune base, aucun compte et aucune clé locale n’ont été créés pendant cette session. Il faut d’abord récupérer le SQL canonique du schéma initial et des politiques RLS. Il ne faut pas exporter ni modifier la base de production pour contourner ce manque.

## Prérequis Windows

1. Installer Docker Desktop, activer le moteur Linux/WSL 2 puis démarrer Docker Desktop.
2. Installer Supabase CLI (méthode Windows documentée par Supabase, par exemple via le bucket Scoop officiel), puis ouvrir un nouveau PowerShell.
3. Dans un dossier de travail local isolé, initialiser Supabase CLI et placer le schéma initial approuvé dans une migration versionnée avant les correctifs incrémentaux.
4. Démarrer le projet local avec `supabase start`, vérifier les endpoints avec `supabase status`, puis appliquer les migrations uniquement à cette instance locale.
5. Charger le jeu fictif `supabase/09_demo_students.sql` après avoir vérifié que les formations et classes de test existent.
6. Créer localement un compte admin, un enseignant activé et un étudiant activé. La classe de l’étudiant doit correspondre aux valeurs de formation ci-dessous. Utiliser en plus un matricule fictif non réclamé pour le test d’activation tardive.

Ne pas exécuter `supabase link`, `supabase db push`, ou une commande pointant vers un projet distant dans ce parcours de test.

## Variables requises

Ne pas inscrire les mots de passe ou les clés dans Git ni les envoyer dans le chat. Placer l’URL et la clé publique de l’instance locale dans `frontend-demo/.env.local` :

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<clé publique locale affichée par supabase status>
SUPABASE_SERVICE_ROLE_KEY=<clé service_role locale, serveur uniquement>
```

La clé `service_role` est nécessaire aux routes serveur d’administration/activation. Elle ne doit jamais être préfixée `NEXT_PUBLIC_`. Les tests eux-mêmes n’utilisent que la clé publique.

Avant `npm run test:ui`, définir ces variables de test dans le processus PowerShell courant :

```powershell
$env:IRGIB_E2E_ALLOW_LOCAL_WRITES = '1'
$env:IRGIB_E2E_ADMIN_EMAIL = '<adresse admin locale>'
$env:IRGIB_E2E_ADMIN_PASSWORD = '<mot de passe admin local>'
$env:IRGIB_E2E_TEACHER_ID = '<identifiant ENS-... local>'
$env:IRGIB_E2E_TEACHER_PASSWORD = '<mot de passe enseignant local>'
$env:IRGIB_E2E_STUDENT_MATRICULE = '<matricule TEST fictif déjà activé>'
$env:IRGIB_E2E_STUDENT_PASSWORD = '<mot de passe étudiant local>'
$env:IRGIB_E2E_PROGRAM = 'Administration des affaires'
$env:IRGIB_E2E_CYCLE = 'Licence'
$env:IRGIB_E2E_YEAR = '1'
```

Le compte étudiant activé doit être inscrit dans la même classe que la combinaison filière/cycle/année utilisée par le test. Le scénario d’activation tardive demande aussi un matricule de test non réclamé, actif et dans cette classe, ainsi que son mot de passe de recette :

```powershell
$env:IRGIB_E2E_NEW_STUDENT_MATRICULE = '<matricule TEST fictif non réclamé>'
$env:IRGIB_E2E_NEW_STUDENT_PASSWORD = '<mot de passe local réservé au test>'
```

Après avoir confirmé que `NEXT_PUBLIC_SUPABASE_URL` est en `127.0.0.1` ou `localhost`, lancer les tests depuis `frontend-demo` avec `npm run test:ui`. La suite refuse d’exécuter ses écritures si l’URL n’est pas locale ou si `IRGIB_E2E_ALLOW_LOCAL_WRITES` n’est pas exactement `1`.

## Contenu de la suite actuelle

`tests/supabase-workflows.spec.ts` contient les parcours actualisés : connexion/permissions des trois rôles, création et publication de cours, consultation enseignant, lecture et QCM chronométré, résultats et notifications, refus REST/Storage anonyme, remise d’un exposé, activation tardive/Realtime et validation responsive des fichiers.

Les six tests historiques de `tests/frontend.spec.ts` restent présents uniquement pour retracer les anciens sélecteurs ; ils sont désormais marqués comme scénarios remplacés. Les nouveaux tests exigent le socle local décrit plus haut. Un statut « ignoré » signifie que l’instance ou les comptes de recette manquent, jamais que le parcours est validé.

## Limites de sécurité à lever pour une preuve complète

La suite vérifie les frontières de rôle dans l’interface et les refus de requêtes anonymes, mais une validation exhaustive de l’isolation entre deux étudiants et entre deux enseignants demande au moins deux identités fictives par rôle concerné, des cours/classes cloisonnés, et des appels RLS authentifiés ciblant l’identité adverse. Cette preuve ne peut pas être produite sans la base locale reconstruite à partir du SQL canonique manquant.
