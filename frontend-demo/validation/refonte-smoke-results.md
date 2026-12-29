# Résultats de validation locale — refonte visuelle

Vérifications exécutées contre le code local, sans déploiement.

| Vérification | Résultat |
| --- | --- |
| `npm run lint` | Réussi, aucune erreur ESLint |
| `npx tsc --noEmit --incremental false` | Réussi |
| `npm run build` | Réussi, build Next.js de production terminé |
| `npm run test:ui` | 5 réussis, 6 ignorés, 0 échec |

Les cinq tests navigateur passés contrôlent les points d’entrée de rôle, le logo de connexion, l’absence de notification globale au démarrage, le changement et la persistance du thème, l’affichage du mot de passe, l’ouverture animée et la fermeture de la modal d’aide, l’absence de débordement horizontal aux largeurs 360, 390, 768, 850, 1024, 1280 et 1440 px, ainsi que la réduction des animations selon `prefers-reduced-motion`.

Les six scénarios ignorés couvrent la création de cours, les QCM, les exposés, les dépôts de fichiers, l’inscription tardive et les permissions inter-rôles. Ils requièrent une URL `localhost`, la clé publique, des comptes de test, et `IRGIB_E2E_ALLOW_LOCAL_WRITES=1`; les URL distantes sont bloquées par le test afin de protéger la production. Aucun `.env.local`, Docker ou Supabase CLI n’était disponible.

L’inspection a aussi révélé que ces six scénarios contiennent encore des sélecteurs et données de l’ancienne démo (`.demo-menu`, « Enregistrer en démo », « Samuel Hounkpatin »). Ils doivent être adaptés aux comptes et aux données seedées du Supabase local avant de servir de preuve des parcours intégrés actuels.

Le test navigateur a démarré le build local de production sur Chromium. Le script `validation/capture-visual-qa.mjs` a capturé 10 vues publiques (cinq écrans, ordinateur et smartphone) et deux vues de connexion administration en thème sombre. Il a aussi vérifié neuf routes protégées. Bilan : zéro débordement horizontal, zéro erreur JavaScript de page, toutes les routes protégées affichent une connexion sans session. Le détail est dans `validation/visual-qa/report.json`.

Aucun secret n’a été ajouté au code ou au dépôt; aucun déploiement n’a été lancé.
