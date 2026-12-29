# Système visuel IRGIB Academia

## Identité

- Palette : bleu nuit `#101C32`, bleu institutionnel `#102F5A`, bleu d’action `#246BCE`, or `#DFA727`, fond `#F2F5FA`.
- Le logo officiel fourni est archivé comme source dans `public/brand/irgib-academia-logo-source.png`.
- `logo-full-light.png` et `logo-full-dark.png` servent les fonds clairs et marines. Les icônes favicon, PWA, Apple et maskable sont dérivées du symbole livre ouvert et trois barres. L’ancien emblème de Noël n’est plus utilisé.
- Les écrans d’administration, d’enseignement et d’apprentissage gardent leurs responsabilités et leurs navigations propres; le tableau d’accueil de chaque rôle est distinct.

## Composants et mouvement

Les tokens et composants partagés sont dans `src/app/globals.css` et `src/components/`. Les transitions s’appuient sur CSS pour éviter une dépendance d’animation supplémentaire. Les états de chargement utilisent `aria-busy`; les préférences `prefers-reduced-motion` coupent les mouvements non essentiels. Le thème clair/sombre est piloté par le bouton partagé et mémorisé dans le navigateur.

## Périmètre fonctionnel

Cette refonte modifie la présentation et les retours visuels, pas le schéma Supabase ni ses politiques. Les demandes métier existantes continuent d’utiliser les services Supabase présents. Les parcours authentifiés doivent être validés dans un environnement doté de `.env.local` et de comptes autorisés.
