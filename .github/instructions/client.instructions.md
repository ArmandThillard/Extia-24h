---
applyTo: "packages/client/**/*"
---

# Client React

- Le client utilise React 18, TypeScript, Vite, React Router, TanStack Query et Axios. Réutilise les composants, hooks, services et conventions déjà présents avant d'ajouter une nouvelle abstraction.
- Les appels HTTP passent par les services client existants, notamment `src/services/api.ts`. N'introduis pas un second client HTTP ou une autre stratégie d'authentification sans besoin explicite.
- Pour les styles locaux, suis les CSS Modules existants (`*.module.css`) ; réserve les feuilles globales aux styles réellement globaux.
- Préserve l'accessibilité clavier et la sémantique HTML. Le lint inclut `eslint-plugin-jsx-a11y` et interdit `any` explicite.
- Les tests utilisent Vitest, jsdom et les utilitaires Testing Library existants. Ajoute ou adapte des tests près du comportement modifié.
- Pour valider les changements du client, privilégie `npm run test -w @extia-gaming/client`, `npm run typecheck -w @extia-gaming/client` et `npm run lint -w @extia-gaming/client`, selon la portée du changement.

