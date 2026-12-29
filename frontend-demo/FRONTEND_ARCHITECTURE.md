# Architecture du front-end

## Routes et espaces

Next.js sert les accès directs `/admin`, `/enseignant` et `/etudiant`. Les écrans de chaque espace sont séparés dans `admin-pages.tsx`, `teacher-pages.tsx` et `student-pages.tsx`, avec des tableaux de bord dédiés dans `dashboard.tsx`. `course-editor.tsx` porte le parcours de création et modification des cours; `submissions.tsx` gère la remise et la consultation des travaux.

## Données et accès

Le fournisseur historique nommé `DemoProvider` dans `demo-store.tsx` charge maintenant les données persistantes via `lib/supabase/data.ts`, associe la session Auth à un profil institutionnel, et écoute les changements Realtime. Les commandes d’écriture utilisent les services Supabase déjà présents. Les fichiers passent par les services Supabase Storage dans `lib/demo-files.ts`; le nom de module est conservé pour compatibilité avec le code existant.

`course-editor.tsx` garde l’affectation directe de l’enseignant et des classes au cours, les filières/cycles/années, le support et les deux parcours d’exercice. `file-policy.ts` applique les limites de téléversement. Le stockage de préférence du thème dans localStorage ne concerne que l’apparence; il ne remplace pas les données institutionnelles.

## Identité et présentation

Les couleurs, états, animations et règles responsive sont centralisés dans `src/app/globals.css`. Le logo source et ses exports clairs/sombres se trouvent dans `public/brand`; les icônes navigateur et PWA se trouvent dans `public/icons`. Les trois manifestes restent propres à leur espace. Les animations respectent `prefers-reduced-motion`.

La refonte visuelle ne modifie pas les tables, politiques RLS, fonctions SQL, sessions Supabase ni règles métier. Les tests des parcours persistants doivent être exécutés avec l’URL et la clé publique fournies localement ainsi que des comptes autorisés.
