# IRGIB Academia — Frontend autonome

Application de démonstration locale en Next.js, React et TypeScript. Le backend du projet principal reste à la racine, inchangé. Les données et fichiers de démonstration restent dans ce navigateur.

## Démarrage

Installer Node.js 22.12 ou une version plus récente. Dans `frontend-demo`, exécuter

```bash
npm ci
npm run dev
```

Ouvrir http://localhost:3000. La page `/connexion` propose les trois profils fictifs. Le menu Démonstration permet de changer de profil et de réinitialiser les données de présentation. Pour le premier accès enseignant, importer une photo PNG ou JPEG.

## Parcours de création

Dans Administration, ouvrir Cours puis Créer un cours. Saisir le titre, choisir la filière, le cycle, l’année et l’enseignant. Ajouter le support, choisir QCM ou Exposé, configurer puis publier. Les étudiants de la formation reçoivent une notification locale. Un étudiant ajouté ultérieurement retrouve les cours correspondants.

Pour consulter les remises, ouvrir le cours dans l’espace enseignant ou le suivi dans Sessions côté administration. Les fichiers remis sont conservés dans IndexedDB et sont consultables dans le même navigateur.

## Vérifications

```bash
npm run lint
npx tsc --noEmit
npm run build
npx playwright install chromium
npm run test:ui
```

Les tests navigateur démarrent le build sur le port 3201. Pour servir le build manuellement, exécuter `npm run start`. Les résultats sont dans `validation/`.

## Documentation

Consulter `FRONTEND_ARCHITECTURE.md`, `FRONTEND_PAGES.md`, `FRONTEND_AUDIT.md` et `FRONTEND_VALIDATION.md` pour les choix, les parcours et les limites.
