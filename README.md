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
src/app/              routes et UI (aucune logique métier) ; (application)/ = écrans connectés
src/components/ui/    design system (composants de présentation)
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

## Interface : design system et contrôle visuel
- **Tokens** (clair et sombre via `prefers-color-scheme`) : `src/app/globals.css`, un seul `@theme inline` ; la palette par défaut de Tailwind est retirée (`--color-*: initial`), seules les couleurs du projet existent.
- **Composants** : `src/components/ui/` (Bouton, LienBouton, LienTexte, Champ, ChampTexte, ChampListe, CaseACocher, Carte, Badge, Encart, EntetePage, Tableau, TexteDoux, Chargement) ; navigation dans `src/components/navigation/`.
- **Polices** : Source Sans 3 (texte) et Bitter (titres), auto-hébergées via `next/font/local` (`src/app/polices/`, licence OFL).
- **Menu « Plus »** (téléphone) : popover natif ; sans support (Safari iOS < 17), un lien vers `/plus` le remplace (détection CSS `@supports selector(:popover-open)`).
- **Icônes** : `lucide-react`, importées une par une (`lucide-react/icons/<nom>`).

### Contrastes
```bash
node scripts/contrastes.mjs              # chaque paire de tokens, clair et sombre, + themeColor = --fond (code 1 sinon)
node scripts/contrastes.mjs --markdown   # tableau pour une PR
```

### Contrôle visuel (Playwright Python + Chromium, outils du poste)
```bash
pg_ctlcluster 16 main start                                  # si PostgreSQL est arrêté
export CONTROLE_UI_MOT_DE_PASSE='mot de passe de test ≥ 12 car.'   # jamais écrit dans un fichier du dépôt
python3 scripts/controle-ui.py --build --donnees-demo        # build + données de démonstration (idempotent)
python3 scripts/controle-ui.py                               # ensuite (après un `npm run build`)
```
Le script génère des `AUTH_*` de test (`scripts/generer-auth.mjs`) et les passe en variables d'environnement à `next start -p 3100` (elles priment sur `.env`, qui n'est pas modifié ; identifiant : `CONTROLE_UI_IDENTIFIANT`, défaut `controle-ui`). Il se connecte par le formulaire, crée au besoin des données de démonstration **uniquement si `DATABASE_URL` vise localhost**, puis capture chaque écran à 360, 390 et 1280 px en clair et en sombre dans `/tmp/captures` (`--sortie` pour changer), ainsi que la vue écran du tableau de bord et le menu « Plus » sur téléphone. À 360 px, il vérifie `scrollWidth <= clientWidth` et que chaque lien, bouton et champ visible mesure au moins 44 px de haut (case à cocher : son libellé) ; il sort en erreur sinon, ou en cas de réponse HTTP ≥ 400. `--donnees-demo` est idempotent : les mouvements ne sont créés qu'une fois, et le seuil de PER-18V au Magasin est recalé sur son stock pour qu'une alerte existe toujours. Le mot de passe est transmis à `generer-auth.mjs` par variable d'environnement (`AUTH_MOT_DE_PASSE_A_HACHER`), jamais en argument.

## Déployer sur Vercel
1. Importer le repo dans Vercel (preset Next.js).
2. **Storage → Neon** : crée la base et injecte `DATABASE_URL`.
3. **Settings → Environment Variables** : `AUTH_IDENTIFIANT`, `AUTH_SECRET` et `AUTH_MOT_DE_PASSE_HASH_B64` (générés par `npm run auth:generer`).
4. Redéployer. Le script `vercel-build` applique les migrations (`drizzle-kit migrate`) avant le build.
5. **GitHub → Settings → Secrets and variables → Actions** : ajouter `NEON_API_KEY`. Le workflow `nettoyage-branche-neon.yml` supprime la branche Neon `preview/<branche>` à la fermeture de chaque PR ; sans lui, la limite de 10 branches du plan gratuit bloque les prévisualisations.
