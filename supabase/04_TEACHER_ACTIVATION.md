# Activation initiale d’un compte enseignant

## SQL à appliquer

Dans le projet Supabase IRGIB, ouvre **SQL Editor** → **New query**, colle le contenu de `04_teacher_activation.sql`, puis clique sur **Run**. Résultat attendu : **Success. No rows returned**. Cette migration ajoute l’état d’activation et deux fonctions serveur limitées au rôle `service_role`; elle ne désactive pas RLS.

## Parcours après publication

1. Dans l’espace administration, ouvre **Enseignants** puis **Ajouter un enseignant**.
2. Saisis le prénom, le nom, l’adresse e-mail institutionnelle et la matière. Aucun mot de passe n’est demandé à l’administration.
3. Le site crée le compte et affiche un identifiant `ENS-…`. Copie-le et transmets-le directement à l’enseignant.
4. L’enseignant ouvre `/enseignant`, choisit **Première connexion avec mon identifiant enseignant**, puis renseigne l’identifiant et le mot de passe qu’il choisit.
5. Pour les connexions suivantes, il saisit le même identifiant et son mot de passe sur `/enseignant`.

L’identifiant est créé côté serveur avec une valeur aléatoire. L’activation est limitée à une seule réussite et les routes d’activation/connexion sont limitées en nombre d’essais. L’adresse e-mail du professeur n’est pas exposée par la vérification de son identifiant.
