# Architecture du frontend

`src/app/[[...path]]` accueille les routes de démonstration. Les navigations restent séparées par rôle. `course-editor.tsx` porte le parcours unique de création et de modification. `teacher-profile.tsx` fournit les photos et la sélection de fichiers. `submissions.tsx` affiche la remise et les pièces jointes. Les vues de rôle se trouvent dans `admin-pages.tsx`, `teacher-pages.tsx` et `student-pages.tsx`.

`programs.ts` centralise les formations de démonstration et les niveaux. `file-policy.ts` centralise les limites de fichiers. `types.ts` définit les données de vue, `demo-data.ts` les exemples. `demo-store.tsx` et `demo-repository.ts` gèrent les modifications locales. `demo-files.ts` conserve les fichiers dans IndexedDB.

## Intégration ultérieure

Le contrat de vue prévoit la cible filière, cycle et année, l’enseignant, le support, la durée et les dates, le type d’exercice, les questions avec barème ou la consigne, ainsi que les fichiers et la date de remise. La photo est une ressource associée au profil enseignant.

L’intégration devra remplacer les opérations locales par les lectures et commandes du serveur, et fournir les références institutionnelles validées. Les fichiers de démonstration et les liens locaux ne sont pas partagés entre appareils. Le backend existant est conservé séparément.
