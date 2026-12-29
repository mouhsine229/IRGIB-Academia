# Validation de la refonte IRGIB Academia

## Contrôles locaux

La compilation de production, TypeScript, ESLint et les tests navigateur de l’identité, des entrées de rôle, du thème, du contrôle de mot de passe, de la modal d’aide, du mouvement réduit et des largeurs mobiles sont exécutés localement. Les résultats exacts sont consignés dans `validation/refonte-smoke-results.md`.

Les captures desktop et mobile des écrans publics sont dans `validation/visual-qa/`. `capture-visual-qa.mjs` les régénère depuis `http://localhost:3201`; `report.json` consigne aussi les routes protégées, les débordements et les erreurs de page.

Les tests qui créent des cours, des sessions, des réponses, des remises et des résultats n’acceptent que `localhost` et exigent `IRGIB_E2E_ALLOW_LOCAL_WRITES=1`. Ils sont ignorés ici, car Docker, Supabase CLI, les clés locales et les comptes ne sont pas présents. Plusieurs scénarios contiennent aussi encore des fixtures de l’ancienne démo; ils doivent être adaptés aux comptes seedés de l’instance locale avant la validation métier.

## Ce que vérifient les tests navigateur autonomes

- Les points d’entrée publics affichent le formulaire et l’identité du bon espace.
- Le thème clair/sombre bascule, persiste dans le navigateur et revient correctement après rechargement.
- Les écrans d’accès n’introduisent pas de débordement horizontal aux largeurs 360, 390, 768, 850, 1024, 1280 et 1440 pixels.
- La préférence `prefers-reduced-motion` désactive l’animation d’entrée du formulaire.
- La route d’accès à l’administration permet de basculer le mot de passe et d’ouvrir/fermer la modal d’aide animée.

## Limites de validation

Sans variables Supabase et identifiants de test autorisés, la création de cours, les permissions RLS, les fichiers, Realtime, les évaluations et les résultats ne peuvent pas être rejoués en condition réelle depuis cette session. Les dashboards, la bibliothèque et les pages protégées affichent bien la connexion sans session, mais leur rendu authentifié n’a pas été capturé. Aucun déploiement n’a été effectué.
