# Stack du projet : Next.js · Drizzle · Vercel (gestion-stock)

> Fichier de stack de gestion-stock, lu par les agents de `.claude/agents/` (kit `jaymz1979/agents-experts`). Propriétaire : l'architecte solution ; toute modification passe par une PR revue par le tech lead.

## Emplacements
- Specs : `docs/specs/` · Architecture : `docs/architecture/` · ADR : `docs/adr/` · Dette : `docs/dette.md` (créé à la première entrée)
- Sécurité : `docs/securite/` (modèles de menaces, acceptations de risque)
- Branche principale : `main` · Branches : `feat/us-XX-…`, `feat/ui-…` (interface), `fix/…`, `chore/…`

## Stack
- Next.js 16 (App Router, `cacheComponents` actif), TypeScript, Tailwind v4
- Drizzle ORM sur PostgreSQL (Neon) ; Zod pour la validation
- Déploiement Vercel : la fusion dans `main` déploie la production ; chaque PR a une preview
- `AGENTS.md` est régénéré par `next dev` : lire le guide de `node_modules/next/dist/docs/` avant d'utiliser une API Next.js

## Vérifications (toutes vertes avant la PR, rejouées par la CI)
- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`
- La CI lance aussi `npx next typegen` et `npx drizzle-kit check`

## Couches et règle de dépendance (ADR-0005)
Écriture : `app → server/actions → server/services → domain`. Lecture : `app → server/lectures → server/services → domain`.
Les **racines de composition** `server/actions` (via `actionProtegee()`) et `server/lectures.ts` sont les seuls points, hors services, qui obtiennent `getDb()` et l'injectent dans les services ; les services reçoivent `db` en paramètre et renvoient des types du domaine (mappers).

| Module (`src/…`) | Peut importer | Ne doit pas importer |
|---|---|---|
| `app`, `components` | `server/actions`, `server/lectures`, `server/auth`, `domain` | `server/db`, `server/services` |
| `server/actions` | `server/services`, `server/db`, `server/auth`, `domain` | `app`, `components`, `server/lectures` |
| `server/lectures.ts` (`import "server-only"` obligatoire) | `server/services`, `server/db`, `domain` | `app`, `components`, `server/actions` |
| `server/services` | `server/db`, `domain`, autres services | `app`, `components`, `server/actions`, `server/lectures` |
| `domain` | `zod`, `decimal.js`, `domain` uniquement | tout le reste (Next.js, React, Drizzle, `server/*`, `app`, `components`) |

- `server/lectures.ts` ne fait que lier `getDb()` : aucune logique, aucune requête. Une nouvelle lecture = un service (avec `db` en paramètre) + une ligne `avecDb(…)`.
- L'autorisation des lectures reste dans les pages et composants (`exigerSession()` / `lireSession()`), comme avant l'introduction de `lectures.ts`.
- **Outil qui la vérifie** : `tests/unit/regle-dependance.test.ts` (Vitest, projet `unit`, lancé par `npm test` en CI). Il applique le tableau ci-dessus à tous les fichiers de `src/`, sous toute forme d'import (statique, `export … from`, effet de bord, `import()`, `require`, `import type`), extraits par `ts.preProcessFile` (API du compilateur TypeScript déjà installé, ignore commentaires et chaînes) puis résolus (alias `@/`, chemins relatifs). Il vérifie aussi que `src/server/lectures.ts` importe `server-only`.

## Sécurité (mécanisme obligatoire)
- Toute Server Action est construite avec `actionProtegee()`, vérifié par `tests/unit/actions-securite.test.ts`.
- Toute entrée externe est validée avec Zod (`valider()` de `src/domain/validation.ts`).
- Aucun secret en dur ; variables d'environnement définies dans Vercel pour Production **et** Preview.

## Sécurité de la chaîne (propriétaire : devsecops)
- État au 2026-12-13 : la CI lance typecheck, lint, format, `drizzle-kit check`, tests et build ; **aucun contrôle de sécurité dédié** (secrets, SAST, SCA) n'est encore en place.
- À mettre en place (dette) : `<gitleaks>` en CI, `npm audit --audit-level=high` ou `<Trivy fs>` pour les dépendances, `<Semgrep>` pour le code, Dependabot ou Renovate pour les mises à jour.
- Niveau OWASP ASVS visé : `<1 : application personnelle sans donnée sensible>`.

## Conformité
- Aucune contrainte réglementaire identifiée (application personnelle).

## Conventions
- **Erreurs** : erreurs métier en `Resultat<T>` (`src/domain/resultat.ts`) ; erreurs techniques journalisées, message neutre pour l'utilisateur.
- **Données** : quantités et montants en `Decimal` / `string`, jamais `number`.
- **Transactions** : toute écriture de stock passe par une transaction avec verrou (ADR-0002).
- **Formats** : `formaterMontant`, `formaterQuantite`, `formaterQuantiteUnite` (`src/domain/valorisation.ts`).
- **Tests** : Vitest, projets `unit` et `integration` (base de test locale).

## Preview (définition d'une preview fonctionnelle)
- Déploiement Vercel de la branche à l'état `READY`.
- `GET <url-preview>/connexion` répond 200, et une page protégée sans session redirige vers `/connexion`.
- Variables d'environnement présentes pour l'environnement Preview (dont `AUTH_*`).
- CI : `gh api repos/{owner}/{repo}/commits/{sha}/check-runs` et `…/status`.

## Livraison
- Branche → PR → preview Vercel automatique ; fusion dans `main` (après ✅) → déploiement de production Vercel, migrations Drizzle comprises (`vercel-build`).
- Retour arrière : revert de la PR, ou remise en production d'un déploiement précédent dans Vercel ; les migrations ne sont pas annulées, d'où l'obligation de migrations additives.
- Aucun dépôt de configuration séparé.

## Exploitation
- Variables par environnement (Production, Preview, Développement) dans Vercel ; branches de base Neon par preview, nettoyées par le workflow `nettoyage-branche-neon.yml`.
- Erreurs d'exécution et journaux : Vercel ; sauvegardes : Neon.
- Notifications de la chaîne (PR ouverte, revue, fusion, CI en échec) : workflow `notifications-telegram.yml` (modèle du kit `jaymz1979/agents-experts`, mode d'emploi dans son `docs/notifications-telegram.md`), secrets de dépôt `TELEGRAM_BOT_TOKEN` et `TELEGRAM_CHAT_ID`.

## Points de revue propres à la stack (tech lead)
- Server Components par défaut, `"use client"` minimal et jamais sur un composant qui lit des données.
- Avec `cacheComponents`, tout accès à des données dynamiques (requête, cookies, searchParams) reste dans un `<Suspense>` ; ne pas le remonter dans un layout.
- Requêtes Drizzle : N+1, pagination.

## Interface
- Tokens Tailwind v4 dans `src/app/globals.css` : valeurs brutes dans `:root` (clair) et dans `@media (prefers-color-scheme: dark) { :root { … } }` (sombre), puis **un seul** `@theme inline` au niveau racine. Ne **jamais** imbriquer `@theme` dans un `@media` ou un sélecteur.
- Composants réutilisables dans `src/components/ui/` ; aucune couleur en dur ni `dark:` dans les pages.
- Cibles tactiles ≥ 44 px (règle du projet, plus stricte que l'AA).
- Polices via `next/font` ; icônes importées une par une.
- Contrastes : `node scripts/contrastes.mjs --markdown` (toute nouvelle paire de tokens est ajoutée au script).
- Rendu : `python3 scripts/controle-ui.py` (Playwright Python du poste, pas une dépendance du projet).
