# Gestion de stock — règles du projet

@AGENTS.md

## Chaîne d'agents (`.claude/agents/`)
`analyste-fonctionnel` → `architecte-solution` → `developpeur` ⇄ `tech-lead`
`expert-front` ⇄ `tech-lead` pour l'interface (design system, refonte, accessibilité). Même processus de livraison que le developpeur ; l'expert-front part d'une story avec critères d'interface rédigée par l'analyste.
Le **tech-lead** est aussi propriétaire de l'exploitation (variables par environnement, preview, observabilité, sauvegardes) et du registre `docs/dette.md`.

## Processus de livraison (obligatoire)
1. Une branche par story ou correction : `feat/us-XX-…`, `feat/ui-…` (interface), `fix/…`, `chore/…`. Jamais de commit direct sur `main`, y compris pour la documentation. Une PR = un sujet.
2. Le **developpeur** (ou l'**expert-front** pour l'interface) implémente, vérifie (typecheck, lint, format, tests, build), puis ouvre une PR. Il demande la revue une fois la **CI verte** et le **déploiement de preview fonctionnel**.
3. Le **tech-lead** revoit **chaque PR** et publie sa revue sur la PR.
4. Verdict ❌ (à reprendre) ou ⚠️ (CI ou preview à compléter) → retour à l'auteur de la PR, qui corrige puis redemande une revue. **Boucle jusqu'à ✅ Approuvé.**
5. Fusion dans `main` **uniquement** après ✅. La fusion déclenche le déploiement Vercel.
6. **Clôture de story** : l'**analyste-fonctionnel** recette les scénarios Gherkin sur l'application déployée et met à jour la spec (statut, journal des décisions) ; l'**architecte-solution** met à jour l'architecture et le statut des ADR touchés.

## Principes techniques
- SOLID, DRY, KISS, YAGNI ; règle de dépendance `app → server/actions → server/services → domain`.
- Le domaine (`src/domain`) ne dépend ni de Next.js ni de Drizzle ; les services renvoient des types du domaine (mappers).
- Toute Server Action est construite avec `actionProtegee()` (vérifié par `tests/unit/actions-securite.test.ts`).
- Quantités et montants : `Decimal` / `string`, jamais `number`.
- Toute écriture de stock passe par une transaction avec verrou (ADR-0002).
- Références : `docs/specs`, `docs/architecture`, `docs/adr`, `docs/dette.md` (créé à la première entrée de dette).
