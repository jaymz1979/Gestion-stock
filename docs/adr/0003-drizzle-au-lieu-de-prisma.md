# ADR-0003 — Drizzle ORM au lieu de Prisma

**Statut** : Accepté · Remplace la partie « accès aux données (Prisma) » de l'[ADR-0001](0001-stack-technique.md) · **Date** : 2026-12-12 · **Accepté le** : 2026-12-13 (V1 en production)

## Contexte
L'ADR-0001 retenait Prisma. À l'implémentation, deux points sont apparus :
1. Prisma ne sait pas déclarer dans son schéma les contraintes `CHECK` (stock ≥ 0, quantité > 0), ni les index sur expression (`lower(nom)`), qui sont au cœur de l'ADR-0002. Il aurait fallu les ajouter à la main dans chaque migration SQL générée.
2. Le moteur de migration Prisma est un binaire téléchargé à part, ce qui le rend fragile dans les environnements où le réseau est filtré (CI d'entreprise, proxy).

## Attributs de qualité visés
| Attribut | Scénario |
|---|---|
| Intégrité | Toute contrainte de l'ADR-0002 est déclarée dans le schéma ; une migration qui l'omettrait fait échouer la CI |
| Reproductibilité | Installation et migrations sans binaire téléchargé à part, y compris derrière un proxy |

## Décision
Utiliser **Drizzle ORM** (`drizzle-orm` + `drizzle-kit`), entièrement en TypeScript.

## Options considérées
| Option | Verdict |
|---|---|
| Prisma + SQL ajouté à la main dans les migrations | ❌ Les contraintes n'existent pas dans le schéma, d'où un risque de les perdre ou de diverger |
| **Drizzle** | ✅ `check()`, index sur expression, `.for("update")` natifs ; SQL lisible |
| Kysely (query builder) | ❌ Pas de gestion intégrée des migrations à partir d'un schéma |

## Conséquences
**Positives** : toutes les contraintes de l'ADR-0002 sont déclarées dans `src/server/db/schema.ts` et générées dans les migrations (`drizzle/`) ; verrous `FOR UPDATE` / `FOR SHARE` sans SQL brut ; aucun binaire.
**Négatives** : `drizzle-orm` (0.45) et `drizzle-kit` (0.31) sont en version 0.x ; écosystème plus jeune que Prisma ; les `numeric` sont renvoyés en `string` (ce qui est voulu ici, puisqu'on les convertit en `Decimal`).

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Changement incompatible dans une version 0.x | Versions figées par `package-lock.json` (`npm ci` en CI) ; migrations SQL versionnées et relues |
| Migration générée incorrecte | Relecture du SQL généré en revue de code ; `npx drizzle-kit check` en CI ; migrations rejouées sur une base vierge avant les tests d'intégration (`tests/integration/global-setup.ts`) |

## Fonctions de contrôle
- `npx drizzle-kit check` (CI) : cohérence des migrations avec le schéma.
- `tests/integration/global-setup.ts` : applique toutes les migrations de `drizzle/` sur PostgreSQL 16 avant les tests d'intégration.
- Production : `vercel-build` (`drizzle-kit migrate && next build`) applique les migrations avant le build ; migrations additives uniquement (`docs/stack.md`, « Livraison »).

## Sources
- Drizzle ORM, *Indexes & Constraints* (`check()`, index sur expression) : https://orm.drizzle.team/docs/indexes-constraints
- Prisma, *Check constraints* : le guide crée les contraintes `CHECK` en SQL, puis les retrouve appliquées « au niveau de la base » après introspection : https://www.prisma.io/docs/orm/v6/more/troubleshooting/check-constraints. ⚠️ Hypothèse : la page ne dit pas explicitement que le schéma Prisma n'a aucune syntaxe pour les déclarer ; c'est ce que montre son exemple, et ce qu'on a constaté à l'implémentation.
- Vérification des deux liens : 2026-12-13.
