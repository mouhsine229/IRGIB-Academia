# État de la livraison

Cette version reste une candidate de travail. Les conditions de livraison institutionnelle ne sont pas satisfaites.

## Changements depuis la candidate précédente

- Supports pédagogiques visibles et téléchargeables depuis la lecture étudiante.
- Réponses d’évaluation conservées localement pendant la coupure, reprise à la reconnexion ou au retour sur l’onglet, synchronisation manuelle et indication de l’état.
- Remise désactivée dans l’interface tant que des réponses locales restent en attente.
- Pagination des cours, étudiants, enseignants et inscrits d’une session dans l’administration.
- Pages globales de chargement, d’erreur et de page introuvable, avec styles adaptés aux petits écrans.

## Travaux et validations restant ouverts

- Le cycle d’annulation et d’archivage et l’intégrité transactionnelle des évaluations n’ont pas fait l’objet d’une correction complète ni d’une recette exhaustive.
- La file locale ne fournit pas de versionnement serveur des réponses. Les conflits entre onglets et appareils restent à traiter.
- Les liens de session, le cycle de vie des comptes, la correction exceptionnelle des inscriptions, le journal d’audit et la pagination des autres listes restent incomplets.
- Le déploiement Docker et HTTPS, les tests de cybersécurité et la restauration des fichiers en environnement de déploiement restent à valider.
- Les essais mobiles et clavier ainsi que les autres scénarios demandés ne sont pas exhaustifs.

Voir `VALIDATION.md` pour les résultats réellement obtenus.
