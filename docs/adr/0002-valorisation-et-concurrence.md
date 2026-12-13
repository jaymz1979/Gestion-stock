# ADR-0002 — Valorisation au CMP et gestion de la concurrence

**Statut** : Proposé · **Date** : 2026-12-12

## Contexte
Le stock est valorisé au coût moyen pondéré (CMP), calculé tous lieux confondus (H3). Un stock ne doit jamais devenir négatif (H6), même avec deux saisies simultanées. Les quantités peuvent être décimales (H2). Les mouvements ne sont jamais modifiés (H5).

## Décision
1. **Stocker `quantite_totale` et `valeur_totale` par article**, pas le CMP. On a CMP = valeur ÷ quantité, calculé à la lecture et arrondi à 2 décimales à l'affichage seulement.
   - Entrée : `valeur += q × prix_achat` ; `quantité += q`
   - Sortie : `valeur -= q × CMP` ; `quantité -= q` (si la quantité tombe à 0, la valeur est forcée à 0)
   - Transfert : ne change ni la valeur ni la quantité totales
   - Annulation d'entrée : `valeur -= q × prix_achat d'origine`, **exacte**, car elle n'est autorisée que si aucune sortie non annulée de l'article n'a eu lieu depuis l'entrée (RG-21, amendement du 13/12/2026, voir ci-dessous)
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
**Négatives** : une entrée déjà consommée par une sortie ne peut plus être annulée (voir l'amendement) ; les verrous imposent des requêtes `FOR UPDATE` explicites.

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Interblocage lors d'opérations multi-lignes | Ordre de verrouillage fixe : article, puis stocks par `lieu_id` croissant |
| Valeur résiduelle non nulle quand la quantité vaut 0 (arrondis) | Remise à 0 de la valeur quand la quantité atteint 0 |
| Désynchronisation entre `STOCK` et `MOUVEMENT` | Script de contrôle (somme des mouvements = stock) en test d'intégration et en tâche hebdomadaire |
| Saisie antidatée demandée plus tard | Nécessitera un recalcul par rejeu de l'historique : nouvel ADR |

## Amendement du 13/12/2026 — annulation d'une entrée (RG-21)
**Constat** (revue tech lead, PR #11) : retirer `q × prix d'origine` après des sorties est une approximation qui peut rendre la valeur négative. La borner à la valeur présente évite l'erreur technique, mais peut laisser du stock valorisé à 0.
**Décision** (product owner, option B) : l'annulation d'une entrée n'est autorisée que si **aucune sortie non annulée** de l'article n'a eu lieu depuis l'entrée. Les entrées, les transferts et les sorties annulées intervenus depuis ne faussent pas le calcul : la restauration est alors **exacte**. Sinon, la correction se fait par une sortie « Casse ou perte ».
**Conséquence** : `annulerEntree()` n'a plus de borne ; une valeur à retirer supérieure à la valeur présente est une violation d'invariant (exception).
