# Gestion de stock

Application de gestion de stock multi-lieux avec valorisation (quincaillerie, menuiserie, jardinage, outillage).

- Spécification : [docs/specs/gestion-stock-v1.md](docs/specs/gestion-stock-v1.md)
- Architecture : [docs/architecture/architecture-v1.md](docs/architecture/architecture-v1.md), [ADR](docs/adr)

## Stack
Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS · Drizzle ORM · PostgreSQL 16 · Zod · Vitest

## Démarrer en local
```bash
cp .env.example .env
docker compose up -d        # PostgreSQL : bases "stock" et "stock_test"
npm install
npm run db:migrate          # applique les migrations du dossier drizzle/
npm run dev                 # http://localhost:3000
```

## Scripts
| Commande | Rôle |
|---|---|
| `npm test` | Tests unitaires et d'intégration (sur une vraie base PostgreSQL de test) |
| `npm run test:unit` | Tests unitaires seuls, sans base |
| `npm run typecheck` / `npm run lint` | Vérifications statiques |
| `npm run db:generate` | Génère une migration après modification de `src/server/db/schema.ts` |
| `npm run db:studio` | Explorateur de base |

## Structure
```
src/app/              routes et UI (aucune logique métier)
src/server/actions/   Server Actions : adaptateurs fins (validation, puis appel du service)
src/server/services/  logique applicative et transactions
src/domain/           règles métier pures (Zod, types, erreurs)
src/server/db/        schéma Drizzle et client
drizzle/              migrations SQL versionnées
tests/                unit/ et integration/
```

## Avancement
| Story | Statut |
|---|---|
| US-01 Lieux | ✅ |
| US-02 Articles | ✅ |
| US-03 à US-10 | À faire |
