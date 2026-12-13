# ADR-0001 — Stack technique : Next.js full-stack + PostgreSQL

**Statut** : Accepté, partiellement remplacé par [ADR-0003](0003-drizzle-au-lieu-de-prisma.md) (ORM) et [ADR-0004](0004-session-jose-au-lieu-d-authjs.md) (authentification) · **Date** : 2026-12-12 · **Accepté le** : 2026-12-13 (V1 en production)

## Contexte
Application de gestion de stock pour un seul gérant, avec plusieurs lieux et un stock valorisé. Front Next.js imposé. Projet perso : budget nul, un seul développeur. Les exigences de la spec imposent des transactions multi-lignes (transfert, annulation), une protection contre les accès concurrents et une arithmétique décimale exacte.

## Attributs de qualité visés
| Attribut | Scénario |
|---|---|
| Intégrité | Un transfert ou une annulation modifie plusieurs lignes en une seule transaction : tout ou rien (RG-16, RG-22) |
| Coût | Exploitation à 0 € (offres gratuites Vercel et Neon) |
| Time-to-market | Un seul projet, un seul langage, un seul déploiement |
| Testabilité | Règles métier testées sans Next.js ni base (`src/domain`, Vitest) |

## Décision
Un **monolithe Next.js** (App Router, TypeScript strict), avec la logique métier isolée dans `src/domain` et `src/server/services`. Base **PostgreSQL**. Hébergement **Vercel + Neon**.

Deux briques de la décision initiale ont été remplacées à l'implémentation, sans remettre en cause le reste :

| Brique | Choix initial (12/12/2026) | Choix en vigueur | Décision |
|---|---|---|---|
| Accès aux données | Prisma | **Drizzle ORM** | [ADR-0003](0003-drizzle-au-lieu-de-prisma.md) |
| Authentification | Auth.js (Credentials, un seul compte) | **Session signée `jose`** dans un cookie, mot de passe `bcryptjs` | [ADR-0004](0004-session-jose-au-lieu-d-authjs.md) |

## Options considérées
| Option | Verdict |
|---|---|
| A. Next.js full-stack + PostgreSQL | ✅ Retenue : la plus simple, gratuite, transactionnelle, testable |
| B. Next.js + API Spring Boot | ❌ Deux projets et deux langages : surdimensionné pour un seul utilisateur |
| C. Next.js + Supabase (RLS + RPC) | ❌ Logique métier en PL/pgSQL difficile à tester, dépendance au fournisseur |

## Conséquences
**Positives** : un seul déploiement, un seul langage, coût nul, déploiement de prévisualisation à chaque PR, domaine extractible en API plus tard.
**Négatives** : TypeScript et Next.js à maîtriser (moins familiers que Spring) ; les Server Actions sont des points d'entrée publics et exigent une rigueur de sécurité (authentification et validation à chaque appel) ; les verrous de ligne s'écrivent explicitement (`.for("update")` de Drizzle, ADR-0002 et ADR-0003).

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Server Action appelée sans authentification | Toute action **métier** est construite avec `actionProtegee()` (authentification par `exigerSession()`, validation Zod), vérifié en CI par `tests/unit/actions-securite.test.ts` ; seule exception, publique par conception et listée dans ce test : `src/server/actions/auth.ts` (connexion et déconnexion) |
| Base Neon gratuite mise en veille, d'où une latence au réveil | Acceptable pour un seul utilisateur ; à surveiller |
| Dépendance à Vercel | Le domaine et les services ne dépendent pas de Vercel. Sortie possible par un build Next.js `output: "standalone"` déployé en conteneur ; ⚠️ Hypothèse : ce mode n'est **pas activé** aujourd'hui (`next.config.ts`) et n'a jamais été testé, coût estimé de la sortie : une ligne de configuration, un Dockerfile, et le remplacement des variables d'environnement et des previews Vercel |
| ⚠️ Écart de processus : aucun modèle de menaces (`docs/securite/menaces/`) n'a été produit pour l'exposition de l'application | Modèle de menaces rétroactif à produire par le **devsecops** (voir ADR-0004 pour l'authentification) |

## Fonctions de contrôle
- Pile effective : `package.json` (`next`, `drizzle-orm`, `pg`, `jose`, `bcryptjs` ; ni `prisma` ni `next-auth`).
- Server Actions protégées : `tests/unit/actions-securite.test.ts`.
- Couches et règle de dépendance (`src/domain` sans Next.js ni Drizzle) : `tests/unit/regle-dependance.test.ts` (ADR-0005).
- Vérifications CI (`.github/workflows/ci.yml`) : typecheck, lint, format, `drizzle-kit check`, tests unitaires et d'intégration PostgreSQL 16, build.

## Sources
- Architecture V1 : [`docs/architecture/architecture-v1.md`](../architecture/architecture-v1.md), §2 à §4 (comparaison des options).
- Remplacements : [ADR-0003](0003-drizzle-au-lieu-de-prisma.md), [ADR-0004](0004-session-jose-au-lieu-d-authjs.md).
