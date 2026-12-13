# Gestion de stock

Application de gestion de stock multi-lieux avec valorisation (quincaillerie, menuiserie, jardinage, outillage).

- Spécification : [docs/specs/gestion-stock-v1.md](docs/specs/gestion-stock-v1.md)
- Architecture : [docs/architecture/architecture-v1.md](docs/architecture/architecture-v1.md), [ADR](docs/adr)

## Stack
Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS · Drizzle ORM · PostgreSQL 16 · Zod · Vitest

## Démarrer en local
```bash
cp .env.example .env
npm run auth:generer -- "ton mot de passe"   # copier les 2 lignes affichées dans .env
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
| US-10 Connexion | ✅ |
| US-03 Entrées en stock | ✅ |
| US-07 Consultation du stock et tableau de bord | ✅ |
| US-04 Sorties de stock | ✅ |
| US-05 Transferts entre lieux | ✅ |
| US-09 Seuils et alertes | ✅ |
| US-08 Historique des mouvements | ✅ |
| US-06 Annulation d'un mouvement | ✅ |

## Déployer sur Vercel
1. Importer le repo dans Vercel (preset Next.js).
2. **Storage → Neon** : crée la base et injecte `DATABASE_URL`.
3. **Settings → Environment Variables** : `AUTH_IDENTIFIANT`, `AUTH_SECRET` et `AUTH_MOT_DE_PASSE_HASH_B64` (générés par `npm run auth:generer`).
4. Redéployer. Le script `vercel-build` applique les migrations (`drizzle-kit migrate`) avant le build.
5. **GitHub → Settings → Secrets and variables → Actions** : ajouter `NEON_API_KEY`. Le workflow `nettoyage-branche-neon.yml` supprime la branche Neon `preview/<branche>` à la fermeture de chaque PR ; sans lui, la limite de 10 branches du plan gratuit bloque les prévisualisations.
