# Périmètre de restructuration

Le frontend autonome est conservé dans `frontend-demo`. Le backend à la racine est inchangé. Le parcours de création regroupe titre, cible pédagogique, enseignant, support, exercice et vérification. Les sessions servent au suivi des cours publiés.

Les informations personnelles des enseignants sont en lecture seule. Leur photo est importée et remplacée dans l’espace enseignant. Les remises d’exposé ne produisent aucune note automatique.

## Données institutionnelles à confirmer

Les huit intitulés proposés dans `src/lib/programs.ts` reprennent la liste communiquée pour la démonstration.

- Administration des affaires
- Ingénierie juridique
- Génie informatique et télécom
- Génie des procédés d’expertises et analyses
- Biologie médicale
- Procédés de fabrication et maintenance des équipements industriels
- Hygiène, nutrition, santé et environnement
- Génie des procédés de productions industrielles

Remplacer ou valider les cycles réellement ouverts pour chaque filière, les années d’étude, l’année académique et les identités et photos des enseignants. Les deux cycles sont proposés pour chaque filière à titre de démonstration. Les noms, matricules, cours et travaux de départ sont fictifs.

Le support accepte PDF, PNG et JPEG jusqu’à 20 Mo, conformément au parcours existant. La limite de 5 Mo pour les photos et les limites de cinq fichiers de 10 Mo pour les exposés restent des choix de démonstration à confirmer dans `file-policy.ts`. Aucun traitement serveur des nouveaux dépôts n’est fourni dans cette phase.
