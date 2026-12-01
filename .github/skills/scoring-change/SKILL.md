---
name: scoring-change
description: Guide les changements aux règles de calcul, aux récompenses et aux crédits de points. À utiliser lorsqu'une tâche modifie un barème, un calcul de score, un plafond, un bonus ou l'attribution des crédits.
---

# Modifier les règles de scoring

Traite les règles de points comme une logique métier sensible : une modification peut affecter les calculs, les crédits persistés et les résultats historiques. Commence par comprendre le comportement actuel avant de modifier le code.

## Examiner le flux concerné

1. Identifie la méthode de calcul, le comportement attendu et les cas limites dans la demande.
2. Consulte `docs/calcul-des-points.md`, puis vérifie la règle dans le code actuel. La documentation aide à comprendre le domaine, mais ne remplace pas l'inspection de l'implémentation.
3. Selon la portée, examine :
   - `packages/shared/src/scoring.ts` et `packages/shared/src/schemas/scoring.schema.ts` pour la validation, les calculs, les arrondis et les plafonds ;
   - `packages/server/src/services/play.service.ts` pour la soumission et l'instantané du barème ;
   - `packages/server/src/services/moderation.service.ts` pour la validation, les crédits, l'historique et les plafonds ;
   - les tests partagés et serveur associés, notamment `packages/shared/scoring.test.ts` et `packages/server/__tests__/scoring.integration.test.ts`.
4. Suis la donnée de bout en bout : configuration du barème, validation de l'entrée, calcul individuel ou collectif, multiplicateurs, arrondi, instantané persisté, puis crédit effectif.

## Modifier et valider

- Fais le changement minimal cohérent avec les règles existantes. Préserve les contrats et les déclarations historiques ; ne modifie pas implicitement la signification des instantanés déjà enregistrés.
- Ajoute ou ajuste des tests ciblant le comportement demandé et ses cas limites. Vérifie les tests et assertions existants avant de changer un résultat attendu.
- Mets à jour `docs/calcul-des-points.md` si la règle fonctionnelle ou son paramétrage documenté change.
- Pour les tests de calcul partagés, utilise `npm run test -w @extia-gaming/shared`. Les tests serveur d'intégration nécessitent une base de test dédiée et jetable ; ne les lance pas si la cible de `DATABASE_URL` n'est pas vérifiée. Le `npm test` racine inclut les tests serveur.
- Ne lance pas de migration, de seed, de correction de données ni de recalcul historique sans demande explicite et confirmation de la cible.

