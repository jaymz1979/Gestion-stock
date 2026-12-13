# ADR-0002 — Valorisation au CMP et gestion de la concurrence

**Statut** : Accepté · **Date** : 2026-12-12 · **Amendé le** : 2026-12-13 (RG-21) · **Accepté le** : 2026-12-13 (V1 en production)

## Contexte
Le stock est valorisé au coût moyen pondéré (CMP), calculé tous lieux confondus (H3). Un stock ne doit jamais devenir négatif (H6), même avec deux saisies simultanées. Les quantités peuvent être décimales (H2). Les mouvements ne sont jamais modifiés (H5).

## Attributs de qualité visés
| Attribut | Scénario |
|---|---|
| Intégrité sous concurrence | Deux sorties simultanées de 3 sur un stock de 5 : une seule réussit, le stock ne devient jamais négatif |
| Absence d'interblocage | 20 transferts croisés A↔B simultanés : tous aboutissent ou échouent proprement, total conservé |
| Précision | Aucune dérive d'arrondi : 10 sorties de 1 sur un stock de 10 ramènent quantité et valeur exactement à 0 |
| Idempotence | Un double envoi de la même saisie ne crée qu'un seul mouvement |

## Décision
1. **Stocker `quantite_totale` et `valeur_totale` par article**, pas le CMP. On a CMP = valeur ÷ quantité, calculé à la lecture et arrondi à 2 décimales à l'affichage seulement.
   - Entrée : `valeur += q × prix_achat` ; `quantité += q`
   - Sortie : `valeur -= q × CMP` ; `quantité -= q` (si la quantité tombe à 0, la valeur est forcée à 0)
   - Transfert : ne change ni la valeur ni la quantité totales
   - Annulation d'entrée : `valeur -= q × prix_achat d'origine`, **exacte**, car elle n'est autorisée que si aucune sortie non annulée de l'article n'a eu lieu depuis l'entrée (RG-21, amendement du 13/12/2026, voir ci-dessous)
   - Annulation de sortie : `valeur += valeur enregistrée sur la sortie`
2. **Verrou pessimiste**, dans une transaction, pris dans cet ordre (helpers dans `src/server/services/verrous.ts`, étape 2 dans `src/server/services/mouvements/annulation.ts`) :
   1. `SELECT … FOR UPDATE` sur la ligne `ARTICLE` (`verrouillerArticle()`), dans **tous** les cas d'usage qui écrivent du stock : entrée, sortie, transfert, annulation, seuils ;
   2. pour une annulation seulement, le mouvement d'origine `FOR UPDATE` (statut relu sous verrou) ;
   3. le ou les `LIEU` concernés `FOR SHARE`, par `id` croissant (bloque une désactivation concurrente du lieu) ;
   4. les lignes `STOCK` concernées, verrouillées soit par `SELECT … FOR UPDATE` (sortie ; transfert, par `lieu_id` croissant ; retrait lors d'une annulation d'entrée ou de transfert), soit implicitement par `INSERT … ON CONFLICT DO UPDATE` (entrée ; ajout lors d'une annulation de sortie ou de transfert ; arrivée d'un transfert ; seuils). **Leur ordre n'est pas garanti** : l'annulation d'un transfert verrouille l'arrivée (`FOR UPDATE`) avant le départ (upsert), quel que soit l'ordre des identifiants.

   **Invariant (garantie anti-interblocage)** : aucune écriture de `STOCK` sans verrou préalable de l'`ARTICLE` (étape 1). C'est ce verrou, et non l'ordre des lignes `STOCK`, qui sérialise les écritures d'un même article et exclut l'interblocage. Retirer ou contourner l'étape 1 (traitement par lot, script de correction…) exige un nouvel ADR.
3. **Filets en base** : `CHECK (quantite >= 0)` sur `STOCK`, `CHECK (quantite_totale >= 0)` et `CHECK (valeur_totale >= 0)` sur `ARTICLE`, `CHECK (quantite > 0)` sur `MOUVEMENT`, `UNIQUE (annule_mouvement_id)`, `UNIQUE (idempotency_key)`.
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
| Interblocage lors d'opérations multi-lignes | Invariant du point 2 : verrou de l'article avant toute écriture de `STOCK` ; les lieux sont en plus pris par `id` croissant. Contrôle : revue tech lead de toute PR qui écrit dans `STOCK` (aucun test automatique de l'invariant) |
| Valeur résiduelle non nulle quand la quantité vaut 0 (arrondis) | Remise à 0 de la valeur quand la quantité atteint 0 |
| Désynchronisation entre `STOCK` et `MOUVEMENT` | **Engagé en V1** : les deux sont écrits dans la même transaction, et les tests d'intégration vérifient stock et valeur après chaque cas d'usage. **Cible (non engagée en V1)** : contrôle de rapprochement « somme des mouvements = stock » en test d'intégration et en tâche hebdomadaire ; aucune implémentation à ce jour, tracé dans `docs/dette.md` |
| Saisie antidatée demandée plus tard | Nécessitera un recalcul par rejeu de l'historique : nouvel ADR |

## Amendement du 13/12/2026 — annulation d'une entrée (RG-21)
**Constat** (revue tech lead, PR #11) : retirer `q × prix d'origine` après des sorties est une approximation qui peut rendre la valeur négative. La borner à la valeur présente évite l'erreur technique, mais peut laisser du stock valorisé à 0.
**Décision** (product owner, option B) : l'annulation d'une entrée n'est autorisée que si **aucune sortie non annulée** de l'article n'a eu lieu depuis l'entrée. Les entrées, les transferts et les sorties annulées intervenus depuis ne faussent pas le calcul : la restauration est alors **exacte**. Sinon, la correction se fait par une sortie « Casse ou perte ».
**Conséquence** : `annulerEntree()` n'a plus de borne ; une valeur à retirer supérieure à la valeur présente est une violation d'invariant (exception).

## Fonctions de contrôle
- Contraintes déclarées dans `src/server/db/schema.ts` ; `npx drizzle-kit check` (CI) échoue si les migrations divergent du schéma.
- Concurrence et interblocage (PostgreSQL 16 en CI) : `tests/integration/sortie.test.ts` (deux sorties de 3 sur 5 ; 10 sorties de 1 sur 10 → stock et valeur à 0), `tests/integration/transfert.test.ts` (transfert et sortie simultanés ; 20 transferts croisés A↔B sans interblocage, sans annulation), `tests/integration/annulation.test.ts` (double annulation simultanée du même mouvement), `tests/integration/seuils-alertes.test.ts` (seuil et mouvements simultanés). Aucun test ne fait concourir une annulation de transfert avec d'autres mouvements : l'absence d'interblocage dans ce cas repose sur l'invariant du point 2.
- Idempotence : `tests/integration/entree.test.ts` (double envoi simultané).
- Calcul du CMP et arrondis : `tests/unit/quantite-valorisation.test.ts`.

## Sources
- Drizzle ORM, *Indexes & Constraints* (`check()`, index uniques) : https://orm.drizzle.team/docs/indexes-constraints
- Verrous `FOR UPDATE` / `FOR SHARE` : comportement vérifié par les tests d'intégration ci-dessus sur PostgreSQL 16.
- Spec : `docs/specs/gestion-stock-v1.md` (H2, H3, H5, H6, RG-12, RG-19, RG-21).
