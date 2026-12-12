# ADR-0003 — Drizzle ORM au lieu de Prisma

**Statut** : Proposé (modifie ADR-0001) · **Date** : 2026-12-12

## Contexte
L'ADR-0001 retenait Prisma. À l'implémentation, deux points sont apparus :
1. Prisma ne sait pas déclarer dans son schéma les contraintes `CHECK` (stock ≥ 0, quantité > 0), ni les index sur expression (`lower(nom)`), qui sont au cœur de l'ADR-0002. Il aurait fallu les ajouter à la main dans chaque migration SQL générée.
2. Le moteur de migration Prisma est un binaire téléchargé à part, ce qui le rend fragile dans les environnements où le réseau est filtré (CI d'entreprise, proxy).

## Décision
Utiliser **Drizzle ORM** (`drizzle-orm` + `drizzle-kit`), entièrement en TypeScript.

## Options considérées
| Option | Verdict |
|---|---|
| Prisma + SQL ajouté à la main dans les migrations | ❌ Les contraintes n'existent pas dans le schéma, d'où un risque de les perdre ou de diverger |
| **Drizzle** | ✅ `check()`, index sur expression, `.for("update")` natifs ; SQL lisible |
| Kysely (query builder) | ❌ Pas de gestion intégrée des migrations à partir d'un schéma |

## Conséquences
**Positives** : toutes les contraintes de l'ADR-0002 sont déclarées dans `schema.ts` et générées dans les migrations ; verrou `FOR UPDATE` sans SQL brut ; aucun binaire.
**Négatives** : `drizzle-kit` est en version 0.x ; écosystème plus jeune que Prisma ; les `numeric` sont renvoyés en `string` (ce qui est voulu ici, puisqu'on les convertit en `Decimal`).

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Changement incompatible dans `drizzle-kit` 0.x | Versions figées par `package-lock.json` ; migrations SQL versionnées et relues |
| Migration générée incorrecte | Relecture du SQL généré en revue de code ; migrations rejouées par les tests d'intégration |
