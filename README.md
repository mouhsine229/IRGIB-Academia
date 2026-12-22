# IRGIB Academia

Plateforme pédagogique francophone pour IRGIB AFRICA. Le dépôt contient une application Next.js, un schéma PostgreSQL et des migrations Prisma, avec espaces Administration, Enseignant et Étudiant.

## État de la livraison

Cette livraison reste une candidate de travail. Le build et un parcours pédagogique de bout en bout ont été exécutés sur PostgreSQL local. Consultez `VALIDATION.md` et `IMPLEMENTATION_STATUS.md` pour les résultats et les limites avant tout usage institutionnel.

## Installation locale

Prérequis

- Node.js 22.12 ou plus récent et npm
- PostgreSQL 16 ou plus récent
- Une base dédiée et un compte PostgreSQL disposant des droits de migration

1. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL`, `APP_URL`, `CRON_SECRET` et `UPLOAD_DIR`.
2. Exécuter `npm ci`.
3. Exécuter `npx prisma validate` puis `npm run db:generate`.
4. Exécuter `npm run db:migrate`.
5. Exécuter `npm run admin:create` et suivre les invites.
6. Exécuter `npm run dev` et ouvrir l’adresse indiquée par Next.js.

Pour servir le build de production, exécuter `npm run build` puis `npm run start`. Le script `scripts/finalizer.mjs` doit également tourner en continu avec `FINALIZER_URL` et `CRON_SECRET` pour terminer les activités arrivées à échéance.

## Recette

Exécuter `npm test`, `npm run lint` et `npm run build`. Pour le scénario navigateur, créer une base séparée dont le nom se termine par `_test`, renseigner `TEST_DATABASE_URL` vers cette base, puis appliquer `npm run db:migrate` avec `DATABASE_URL` dirigé vers cette même base. Installer Chromium avec `npx playwright install chromium`, puis lancer `npm run test:e2e` après le build. Les fixtures créent des données fictives dans cette base uniquement.

Les identifiants de recette sont générés avec les préfixes `ADMIN`, `TEACHER`, `STUDENT` et un suffixe unique. Les paramètres de test sont définis dans `tests/e2e/setup.ts`. Pour une installation institutionnelle, créer le premier administrateur avec `npm run admin:create` et suivre les invites.

Pendant une évaluation, les réponses en attente sont conservées dans le stockage local du navigateur et synchronisées à la reconnexion. La page doit rester chargée pour continuer hors ligne. La remise est désactivée tant que des réponses locales sont en attente. Les conflits entre appareils restent à traiter.

## Déploiement sur VPS

1. Installer Docker Engine et Docker Compose sur le VPS Linux. Préparer un domaine et faire pointer son DNS vers le VPS.
2. Copier le dépôt et créer `.env` à partir de `.env.example`. Renseigner `SITE_ADDRESS`, `APP_URL`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` et `CRON_SECRET`. Utiliser un mot de passe de base compatible avec une URL ou encoder ses caractères dans la chaîne de connexion.
3. Exécuter `docker compose up -d --build`. Le service applicatif applique les migrations et le service finalizer traite les échéances chaque minute. Caddy demande les certificats pour le domaine configuré.
4. Exécuter `docker compose exec app npm run admin:create`.
5. Vérifier `docker compose ps`, les journaux avec `docker compose logs` et l’URL `/health` sur le domaine.

La configuration Compose ne publie pas PostgreSQL sur l’hôte. La mise en ligne sur un domaine réel reste à effectuer par l’exploitant. Vérifier la disponibilité du domaine, du certificat et des sauvegardes avant ouverture aux utilisateurs.

## Sauvegardes et reprise

Les scripts `scripts/backup.sh` et `scripts/restore.sh` utilisent Docker Compose et les variables `POSTGRES_USER` et `POSTGRES_DB`. Exécuter le script de sauvegarde depuis un environnement où ces variables sont définies. La restauration demande `RESTORE_CONFIRM=YES` et remplace les objets présents dans la base cible. La répéter sur une base isolée avant de l’utiliser en exploitation. Les fichiers pédagogiques sont stockés dans le volume `uploads` et doivent être sauvegardés séparément.

## Maintenance

Mettre à jour le code, sauvegarder la base et les supports, puis reconstruire avec `docker compose up -d --build`. Pour revenir à une version précédente, restaurer l’image correspondante et vérifier la compatibilité des migrations avec la base. Conserver les sauvegardes hors du VPS selon la politique de l’établissement.
