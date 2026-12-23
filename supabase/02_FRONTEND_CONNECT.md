# Connexion du front-end aux fonctions Supabase

Ce guide s'applique apres l'execution du premier SQL et la creation du compte administrateur. Ne relance pas le premier SQL.

## Executer le SQL complementaire

1. Ouvre le [Dashboard Supabase](https://supabase.com/dashboard) et selectionne le projet `trzwhyobieolreglstky`.
2. Dans le menu de gauche, clique **SQL Editor**.
3. Clique **New query**.
4. Dans l'Explorateur de fichiers Windows, colle ce chemin dans la barre d'adresse :
   `C:\Users\ADMIN\Documents\Codex\2026-12-22\tu-disposes-maintenant-du-cahier-directeur\supabase`
5. Ouvre `02_frontend_operations.sql` avec le Bloc-notes, puis fais **Ctrl+A** et **Ctrl+C**.
6. Reviens dans Supabase SQL Editor, colle le texte et clique **Run**.
7. Le resultat attendu est **Success. No rows returned**. Si une erreur apparait, copie son texte exact sans transmettre de cle.

Le script ajoute les colonnes et fonctions SQL utilisees par l'interface pour les profils, les reponses de lecture, les exposés chronometres et la remise des travaux. Il ne supprime aucune table ni donnee.

## Cle serveur privee (a faire par l'administrateur)

Les pages d'activation par matricule et de creation d'enseignant ont besoin de la cle `service_role`. Elle ne doit jamais etre mise dans un fichier public, un composant client ou Git.

- Pour un essai local, l'administrateur peut la saisir dans `frontend-demo/.env.local` sous `SUPABASE_SERVICE_ROLE_KEY=...`.
- Pour Vercel, ouvrir le projet, cliquer **Settings** > **Environment Variables**, ajouter `SUPABASE_SERVICE_ROLE_KEY`, cocher **Production**, **Preview** et **Development**, puis enregistrer. Relancer ensuite le deploiement.
- La cle publique est deja representee par `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dans `frontend-demo/.env.example`.

Ne colle aucune cle privee dans une conversation ou dans le depot.
