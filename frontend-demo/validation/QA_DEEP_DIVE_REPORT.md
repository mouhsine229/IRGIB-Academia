# Contrôle qualité approfondi — IRGIB Academia

## Périmètre effectivement rendu

Le build de production local a été ouvert dans Chromium. Douze captures ont été prises : accueil/activation étudiant, connexion administration, connexion enseignant, activation enseignant et connexion étudiant, chacune en 1440 × 1000 et 390 × 844 px, plus les connexions administration en thème sombre sur ordinateur et smartphone. Les fichiers et mesures sont dans `validation/visual-qa/`.

Le script a également ouvert neuf routes protégées sans session : les trois espaces, la bibliothèque, un lecteur de cours, la création de cours, une évaluation, les résultats et les notifications. Chacune a affiché le formulaire de connexion attendu. Aucun accès n’a été contourné et aucune donnée n’a été fabriquée.

Le parcours étudiant visible sur `/` est le premier écran d’activation par matricule. L’étape « définir mon mot de passe » dépend de la validation réelle du matricule, donc elle n’a pas pu être ouverte sans Supabase et une entrée autorisée.

## Résultats visuels et corrections

- Les cinq pages publiques s’adaptent aux deux tailles capturées. Le rapport compte zéro débordement horizontal et zéro exception JavaScript de page.
- Le liseré turquoise de la connexion enseignant a été remplacé par l’or institutionnel.
- Le formulaire de connexion mobile commence en haut de son panneau afin de laisser les liens et les boutons visibles.
- Le fournisseur ne déclenche plus une notification globale couvrant les écrans publics au simple chargement lorsque Supabase est absent. Les erreurs de connexion et d’activation restent affichées lors de l’action correspondante.
- Le toast mobile est placé au-dessus du bouton d’installation PWA.
- Le logo source, les variantes clair/sombre, le favicon, les icônes PWA et l’icône maskable ont été vérifiés. Les trois manifestes utilisent la palette marine et or ainsi que les icônes 192, 512 et maskable.

## Animations et interactions vérifiées

- Animations d’entrée du logo et du formulaire visibles dans les captures après leur séquence d’arrivée.
- Le test Playwright valide que `prefers-reduced-motion` coupe l’animation du formulaire.
- Les thèmes clair et sombre basculent et persistent après rechargement.
- En thème sombre, les champs de connexion conservent un fond sombre contrasté et les libellés institutionnels restent dorés ; le contrôle automatisé vérifie leurs couleurs calculées.
- Le contrôle de visibilité du mot de passe fonctionne.
- La modal « Mot de passe oublié » s’ouvre, utilise l’animation prévue et se ferme.
- Les animations de menu, navigation authentifiée, notifications métier, cartes des dashboards, lecture et évaluation ne sont pas exercées, car elles nécessitent une session authentifiée.

## Tests locaux

| Vérification | Résultat |
| --- | --- |
| `npm run lint` | Réussi |
| `npx tsc --noEmit --incremental false` | Réussi |
| `npm run build` | Réussi |
| `npm run test:ui` | 5 réussis, 6 ignorés, 0 échec |
| Capture Chromium | 12 captures, 9 routes protégées, 0 débordement, 0 exception de page |

Les six scénarios métier — assistants, accès par rôle, QCM, exposé/remise, inscription tardive/notifications et fichiers — sont ignorés. L’environnement local manque, et le test exige désormais une URL `localhost`, les clés publiques, des comptes dédiés et `IRGIB_E2E_ALLOW_LOCAL_WRITES=1`. Une URL distante reste ignorée même si elle est configurée, pour ne jamais écrire dans la production.

L’audit du diff a identifié que ces six scénarios sont encore écrits pour l’ancienne démo : ils attendent `.demo-menu`, l’action « Enregistrer en démo » et l’étudiant fixe « Samuel Hounkpatin ». Ces sélecteurs/fixtures ne sont pas dans le front-end connecté actuel. Les exécuter avec un projet Supabase ne démontrerait donc pas les parcours actuels; ils doivent d’abord être réécrits autour des rôles et comptes seedés du Supabase local. Ils restent comptés comme ignorés, jamais comme réussis.

## Blocage Supabase et données

Aucun `.env.local` n’est présent. `.env.local` est couvert par la règle `.env.*` du `.gitignore`; aucun identifiant ou secret n’a été ajouté au dépôt. Docker et Supabase CLI ne sont pas installés dans cet environnement, donc un Supabase local et ses comptes de test n’ont pas pu être démarrés. Les tests d’écriture n’ont pas été dirigés vers le projet de production et aucune donnée distante n’a été modifiée.

Pour exécuter les six scénarios métier sans risque de production, il faut une instance Supabase locale démarrée avec les migrations du dépôt, ses clés locales et des comptes de test dédiés. Tant que cette instance n’est pas disponible, les tableaux de bord authentifiés et les parcours métier restent à valider.

## Fichiers de preuve

- Images : `validation/visual-qa/*.png`
- Mesures et état des routes : `validation/visual-qa/report.json`
- Script de capture : `validation/capture-visual-qa.mjs`
- Synthèse des commandes : `validation/refonte-smoke-results.md`

Aucun commit, push Git ou déploiement Vercel n’a été effectué.
