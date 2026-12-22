# Choix de réalisation

- Next.js et React portent les interfaces et les routes applicatives. PostgreSQL conserve les données et Prisma gère les migrations.
- Les activités chronométrées utilisent des échéances enregistrées côté serveur. Un processus périodique clôt les activités échues.
- Le déploiement proposé utilise Docker Compose et Caddy. Le domaine et les paramètres d’exploitation sont fournis par l’établissement.
- Les scénarios navigateur utilisent une base dédiée dont le nom se termine par `_test`.
- La compilation utilise Webpack, ce qui a permis de terminer le build sur le poste Windows de validation.
