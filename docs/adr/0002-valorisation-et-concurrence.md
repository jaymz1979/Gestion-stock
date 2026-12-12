# ADR-0002 — Valorisation au CMP et gestion de la concurrence

**Statut** : Proposé · **Date** : 2026-12-12

## Contexte
Le stock est valorisé au coût moyen pondéré (CMP), calculé tous lieux confondus (H3). Un stock ne doit jamais devenir négatif (H6), même avec deux saisies simultanées. Les quantités peuvent être décimales (H2). Les mouvements ne sont jamais modifiés (H5).

## Décision
1. **Stocker `quantite_totale` et `valeur_totale` par article**, pas le CMP. On a CMP = valeur ÷ quantité, calculé à la lecture et arrondi à 2 décimales à l'affichage seulement.
   - Entrée : `valeur += q × prix_achat` ; `quantité += q`
   - Sortie : `valeur -= q × CMP` ; `quantité -= q` (si la quantité tombe à 0, la valeur est forcée à 0)
   - Transfert : ne change ni la valeur ni la quantité totales
   - Annulation d'entrée : `valeur -= q × prix_achat d'origine` (approximation acceptée)
   - Annulation de sortie : `valeur += valeur enregistrée sur la sortie`
2. **Verrou pessimiste** : dans une transaction, `SELECT … FOR UPDATE` sur la ligne `ARTICLE`, puis sur les lignes `STOCK` concernées, par `lieu_id` croissant.
3. **Filets en base** : `CHECK (quantite >= 0)` sur `STOCK`, `UNIQUE (annule_mouvement_id)`, `UNIQUE (idempotency_key)`.
4. **Types** : `NUMERIC(14,3)` pour les quantités, `NUMERIC(16,4)` pour les valeurs, `Decimal` côté application, aucun `float`.

## Options considérées
| Option | Verdict |
|---|---|
| Stocker le CMP arrondi à chaque entrée | ❌ Dérive d'arrondi cumulée |
| Recalculer le CMP en rejouant tout l'historique | ❌ Exact mais coûteux, et inutile sans saisie antidatée |
| **Stocker la quantité et la valeur totales** | ✅ Exact, en O(1), simple |
| Verrou optimiste (colonne `version` + nouvel essai) | ❌ Nouvel essai à gérer pour un gain nul avec un seul utilisateur |
| **Verrou pessimiste `FOR UPDATE`** | ✅ Simple et sûr ; contention négligeable |

## Conséquences
**Positives** : valeur exacte, invariants garantis par la base, tests de concurrence déterministes.
**Négatives** : l'annulation d'une entrée ancienne, après des sorties, ne restitue pas exactement le CMP « comme si elle n'avait pas eu lieu » (écart avec RG-21, à valider) ; les verrous imposent `$queryRaw` dans Prisma.

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Interblocage lors d'opérations multi-lignes | Ordre de verrouillage fixe : article, puis stocks par `lieu_id` croissant |
| Valeur résiduelle non nulle quand la quantité vaut 0 (arrondis) | Remise à 0 de la valeur quand la quantité atteint 0 |
| Désynchronisation entre `STOCK` et `MOUVEMENT` | Script de contrôle (somme des mouvements = stock) en test d'intégration et en tâche hebdomadaire |
| Saisie antidatée demandée plus tard | Nécessitera un recalcul par rejeu de l'historique : nouvel ADR |
