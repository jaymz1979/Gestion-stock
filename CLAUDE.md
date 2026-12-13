# Gestion de stock — règles du projet

@AGENTS.md

Ce dépôt est livré par la chaîne d'agents experts de `.claude/agents/`, issue du kit `jaymz1979/agents-experts` : une évolution d'un agent se fait d'abord dans le kit, puis est reportée ici. Tout ce qui dépend de la stack (commandes, couches, sécurité, preview, déploiement) est dans **`docs/stack.md`**, à lire avant toute tâche.

## Chaîne d'agents
```
analyste-fonctionnel → architecte-solution ⇄ devsecops (modèle de menaces)
                     → developpeur ⇄ tech-lead (+ devsecops si PR sensible)
                       expert-front ⇄ tech-lead (interface)
```
| Agent | Propriétaire de |
|---|---|
| analyste-fonctionnel | Specs, glossaire, journal des décisions, recette |
| architecte-solution | Architecture, ADR, `docs/stack.md` |
| developpeur / expert-front | Code et tests de leur PR |
| tech-lead | Revue de toute PR, `docs/dette.md`, exploitation (variables par environnement, preview, observabilité, sauvegardes) |
| devsecops | `docs/securite/` (menaces, exceptions), contrôles de sécurité de la CI, revue des PR sensibles |

## PR sensible (revue devsecops obligatoire en plus du tech lead)
Toute PR qui touche : authentification, autorisation ou sessions ; cryptographie ou secrets ; données personnelles ; un nouveau point d'entrée (Server Action, route, téléversement) ; l'analyse de données externes ; une nouvelle dépendance ; la configuration de déploiement, les variables d'environnement ou la chaîne CI ; un contrôle de sécurité.

## Processus de livraison (obligatoire)
1. **Cadrage** : l'**analyste-fonctionnel** livre des stories prêtes. Pour une nouvelle exposition, un nouveau flux ou une donnée sensible, l'**architecte-solution** fait produire le modèle de menaces par le **devsecops** avant d'accepter l'ADR.
2. Une branche par story ou correction : `feat/us-XX-…`, `feat/ui-…` (interface), `fix/…`, `chore/…`. Jamais de commit direct sur `main`, y compris pour la documentation. Une PR = un sujet, environ 400 lignes utiles au plus.
3. Le **developpeur** (ou l'**expert-front** pour l'interface) implémente, lance les vérifications de `docs/stack.md`, puis ouvre une PR. Il demande la revue une fois la **CI verte** et le **déploiement de preview fonctionnel**.
4. Le **tech-lead** revoit **chaque PR** et publie sa revue sur la PR ; le **devsecops** revoit en plus chaque **PR sensible**.
5. Verdict ❌ (à reprendre) ou ⚠️ (CI, preview ou revue devsecops à compléter) → retour à l'auteur, qui corrige puis redemande une revue. **Boucle jusqu'à ✅ Approuvé.**
6. Fusion dans `main` **uniquement** après ces ✅. La fusion déclenche le déploiement Vercel.
7. **Clôture de story** : l'**analyste-fonctionnel** recette les scénarios Gherkin sur l'application déployée et met à jour la spec (statut, journal des décisions) ; l'**architecte-solution** met à jour l'architecture, le statut des ADR touchés et, si besoin, `docs/stack.md`.

## Principes techniques
- SOLID, DRY, KISS, YAGNI ; règle de dépendance (ADR-0005) : écriture `app → server/actions → server/services → domain`, lecture `app → server/lectures → server/services → domain` (détail et outil dans `docs/stack.md`).
- Le domaine (`src/domain`) ne dépend ni de Next.js ni de Drizzle ; les services renvoient des types du domaine (mappers).
- Toute Server Action est construite avec `actionProtegee()` (vérifié par `tests/unit/actions-securite.test.ts`).
- Quantités et montants : `Decimal` / `string`, jamais `number`.
- Toute écriture de stock passe par une transaction avec verrou (ADR-0002).
- Références : `docs/specs`, `docs/architecture`, `docs/adr`, `docs/stack.md`, `docs/securite`, `docs/dette.md` (créé à la première entrée de dette).
