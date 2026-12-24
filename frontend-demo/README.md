# IRGIB Academia

## Installer un espace sur un appareil

Chaque espace peut être installé séparément depuis son adresse dédiée : `/admin/` pour l’administration, `/enseignant/` pour les enseignants et `/etudiant/` pour les étudiants. Ouvrez l’espace souhaité, puis utilisez **Installer l’espace**.

- Chrome et Edge sur ordinateur ou Android : confirmez l’installation proposée par le navigateur.
- iPhone et iPad : ouvrez le site dans Safari, touchez **Partager**, puis **Sur l’écran d’accueil** et **Ajouter**.
- Les raccourcis ouvrent directement leur espace. Une connexion internet reste requise pour consulter les données institutionnelles; les données privées ne sont pas mises en cache hors ligne.

Application institutionnelle Next.js connectée à Supabase. Les espaces sont séparés et s’ouvrent par leur adresse directe. Aucune page publique ne présente la liste des espaces.

## Adresses publiques

- Administration : <https://irgib-academia.vercel.app/admin> — connexion par e-mail institutionnel et mot de passe.
- Enseignant : <https://irgib-academia.vercel.app/enseignant> — identifiant délivré par l’administration et mot de passe personnel.
- Première activation enseignant : <https://irgib-academia.vercel.app/enseignant/activation>.
- Étudiant : <https://irgib-academia.vercel.app/etudiant> — connexion par matricule ou e-mail.
- Première inscription étudiant : <https://irgib-academia.vercel.app/> — vérification du matricule puis choix du mot de passe.

`/connexion` redirige les anciens liens vers `/etudiant`; aucune page de sélection des espaces n’est publiée.

## Configuration locale

1. Installer Node.js 22.12 ou une version plus récente.
2. Dans `frontend-demo`, copier `.env.example` vers `.env.local`.
3. Renseigner l’URL Supabase et la clé publique dans `.env.local`. Garder `SUPABASE_SERVICE_ROLE_KEY` uniquement dans l’environnement serveur local ou Vercel; ne jamais la publier.
4. Exécuter `npm ci`, puis `npm run dev`.

## Activation des enseignants

L’administration saisit le prénom, le nom, l’adresse e-mail et la matière. Le serveur génère l’identifiant `ENS-…` et l’affiche à transmettre à l’enseignant. Aucun mot de passe initial n’est créé par l’administration. L’enseignant définit son mot de passe à sa première activation.

Avant d’utiliser ce parcours sur Supabase, exécuter `supabase/04_teacher_activation.sql` dans SQL Editor. La migration conserve RLS et limite les fonctions d’activation au rôle serveur `service_role`. Le détail est dans `supabase/04_TEACHER_ACTIVATION.md`.

## Vérifications locales

```bash
npm run lint
npm exec -- tsc --noEmit
npm run build
```

Vercel déploie automatiquement la branche `main` du dépôt GitHub. Le build de production est configuré à la racine `frontend-demo`.
