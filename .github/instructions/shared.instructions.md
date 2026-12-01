---
applyTo: "packages/shared/**/*"
---

# Contrats et logique partagés

- `packages/shared` est la source commune des schémas Zod, des types dérivés et de la logique métier consommés par le client et le serveur. Vérifie les usages dans les deux packages avant de changer une API exportée.
- Préserve la compatibilité des entrées et sorties, sauf si la demande inclut explicitement une évolution du contrat. Utilise les exports existants plutôt que des imports profonds ou des définitions en double.
- Pour toute logique de calcul, conserve les validations et les cas limites déjà établis ; ajoute des tests ciblés qui décrivent le comportement attendu.
- Valide une modification locale avec `npm run test -w @extia-gaming/shared` et, si nécessaire, `npm run build -w @extia-gaming/shared`.

