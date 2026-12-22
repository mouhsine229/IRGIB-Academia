# Validation du 22 décembre 2026

Les sorties des commandes exécutées sur le poste Windows figurent dans `validation/`. La base locale PostgreSQL 17.12 utilisée pour la recette est dédiée aux tests.

| Commande | Résultat |
| --- | --- |
| `npm ci` | Code 0, 548 paquets installés. npm a signalé 4 vulnérabilités de gravité élevée. |
| `npx prisma validate` | Code 0 |
| `npm run db:migrate` | Code 0 sur la base de test |
| `npm run lint` | Code 0 |
| `npm test` | 6 tests réussis |
| `npm run build` | Code 0, compilation et vérification TypeScript |
| `npm run test:e2e` | 1 scénario Chromium réussi |

Le parcours navigateur couvre la préparation et la publication d’un cours, la lecture, le téléchargement d’un support, un contrôle de lecture, la réponse hors ligne, la reprise après reconnexion, la remise et la note attendue de 20/20.

## Limites

Docker est absent du poste. La configuration Compose, le démarrage des conteneurs et HTTPS n’ont pas été validés. Les tests de cybersécurité demandés n’ont pas été effectués. La recette ne couvre pas tous les cas du rapport d’audit. Les avertissements de dépendances restent à examiner par une personne habilitée.

Les données et traces brutes des comptes de test ne sont pas incluses dans l’archive.
