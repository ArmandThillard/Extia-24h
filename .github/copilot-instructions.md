# Instructions Copilot — Extia Gaming 24h

## Contexte du dépôt

- Ce dépôt est un monorepo npm en workspaces : `packages/client` (React, Vite, TypeScript), `packages/server` (Fastify, Prisma, PostgreSQL) et `packages/shared` (schémas Zod, types et logique partagés).
- Avant de créer un contrat, un type ou une règle métier, vérifie s'il existe déjà dans `packages/shared`. Suis les conventions du code voisin et lis les tests associés.
- Le code actuel est la référence pour l'architecture. Consulte la documentation métier ou opérationnelle concernée et signale les divergences au lieu de supposer qu'une ancienne spécification décrit encore le code.

## Changements et validation

- Fais des changements ciblés. Préserve les comportements existants, les formats persistés et les contrats partagés, sauf demande explicite contraire.
- Mets à jour les tests et la documentation directement concernés par un changement fonctionnel.
- Les principales commandes du dépôt sont `npm run build`, `npm test` et `npm run lint -w @extia-gaming/client`. Les scripts de test du package partagé peuvent être exécutés avec `npm run test -w @extia-gaming/shared`.
- **Sécurité des données de test :** `npm test` lance aussi les tests serveur. Ne lance jamais ces tests contre une base de production ou une base contenant des données réelles de participants. Vérifie que `DATABASE_URL` désigne une base de test dédiée et jetable, conformément au README. Si ce n'est pas vérifiable, n'exécute pas les tests serveur et indique cette limite.
- Ne lance pas de commande de migration ou de seed sans vérifier son effet et la base ciblée. Ne consulte, n'affiche et ne recopie jamais de secrets issus des fichiers d'environnement.

