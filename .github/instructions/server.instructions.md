---
applyTo: "packages/server/**/*"
---

# API et serveur

- Le serveur utilise Fastify, TypeScript et Prisma. Dans les zones qui suivent cette organisation, garde les responsabilités cohérentes entre routes, contrôleurs et services.
- Réutilise les schémas et types Zod de `@extia-gaming/shared` pour les contrats API et la validation ; évite de dupliquer leur définition côté serveur.
- Pour une route protégée, vérifie les hooks d'authentification et d'autorisation existants et ajoute des tests couvrant les accès autorisés et refusés pertinents.
- Respecte les protections déjà en place, notamment les cookies, CSRF, CORS, les en-têtes de sécurité et les limites de requêtes. Ne journalise pas de secrets ni de données sensibles.
- Pour une modification Prisma, examine le schéma et les migrations existantes. Ne modifie pas les fichiers générés et ne lance pas de migration sans avoir vérifié la base ciblée.
- Les tests serveur peuvent modifier et supprimer des données. N'exécute pas `npm test -w @extia-gaming/server` ni le `npm test` racine, sauf si `DATABASE_URL` pointe clairement vers une base de test dédiée et jetable. Le README décrit les prérequis, notamment pour `.env.test`.

