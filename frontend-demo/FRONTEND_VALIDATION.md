# Validation du front-end v1.3

## Résultats

La recette a été exécutée sous Windows sur une copie de travail du front-end avec une installation propre des dépendances. Le navigateur utilise le build de production local.

| Commande | Résultat |
| --- | --- |
| `npm ci` | Réussi |
| `npm run lint` | Réussi |
| `npx tsc --noEmit` | Réussi |
| `npm run build` | Réussi |
| `npx playwright install chromium` | Réussi |
| `npm run test:ui` | 6 tests réussis |

Les journaux, le rapport Playwright et les 17 captures sont dans `validation/`. Les captures proviennent des parcours exécutés dans Chromium.

## Parcours vérifiés

- Assistant de création et dialogues aux largeurs 360, 390, 768, 1024 et 1440 pixels.
- Navigation des trois espaces et redirections des anciennes pages.
- Création et publication d’un QCM, remise et calcul du résultat.
- Création et remise d’un exposé, consultation des pièces par l’enseignant et l’administration.
- Inscription tardive et notification du cours attribué.
- Sélections dépendantes et validation des fichiers.

## Limites

Les données restent dans le navigateur. Les notifications et les fichiers ne sont pas synchronisés entre appareils. Le backend existant est conservé sans modification. Les cycles ouverts par filière, les identités et les limites de fichiers indiqués dans `FRONTEND_AUDIT.md` restent à confirmer par l’établissement.

Une installation dans le dossier initial a rencontré un fichier de dépendance verrouillé par un processus local. La recette a été réalisée sur une copie propre des sources du front-end avec le même fichier de verrouillage.
