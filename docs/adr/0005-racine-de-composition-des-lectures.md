# ADR-0005 — Racine de composition des lectures (`server/lectures.ts`) et règle de dépendance vérifiée

**Statut** : Proposé (passe à Accepté à la fusion de la PR #17) · **Date** : 2026-12-13

## Contexte
La règle écrite `app → server/actions → server/services → domain` ne disait pas comment une page (Server Component) lit des données : les Server Actions sont des points d'entrée d'écriture, et les services reçoivent `db` en paramètre. Résultat : 8 fichiers de `src/app` et `src/components` importaient `server/db` pour passer `getDb()` aux services. La règle n'était vérifiée par aucun outil, et le domaine (`src/domain`) ne l'était pas non plus.

## Attributs de qualité visés
- **Maintenabilité** : aucune page ni composant ne dépend de Drizzle ; toute violation fait échouer `npm test` en CI, quelle que soit la forme d'import.
- **Testabilité** : les services restent indépendants de l'instance de base (`db` injecté), donc testables sur la base d'intégration et dans une transaction.
- **Sécurité** : le module qui détient `getDb()` reste hors du paquet client (`import "server-only"` : erreur de build s'il est importé par un composant client).

## Décision
1. **Valider la couche** `src/server/lectures.ts` comme **racine de composition des lectures**, symétrique de `actionProtegee()` pour les écritures. Elle ne contient aucune logique : une ligne `avecDb(service)` par lecture.
2. **Réécrire la règle** en deux chemins et un tableau d'imports autorisés et interdits (détail dans `docs/stack.md`) :
   - écriture `app → server/actions → server/services → domain` ;
   - lecture `app → server/lectures → server/services → domain` ;
   - `app` et `components` n'importent **ni `server/db` ni `server/services`** ; `domain` n'importe que `zod`, `decimal.js` et lui-même ; `server/*` n'importe jamais `app` ni `components`.
3. **Fonction de contrôle** : `tests/unit/regle-dependance.test.ts` applique tout le tableau, avec extraction des imports par `ts.preProcessFile` (compilateur TypeScript déjà installé) au lieu d'une expression régulière.

## Options considérées
| Critère | **A. Racine de composition `lectures.ts`** | B. Services autonomes (`getDb()` dans chaque service) | C. A + outil dédié (dependency-cruiser ou eslint-plugin-boundaries) |
|---|---|---|---|
| Principe | Un module `server-only` lie `getDb()` aux services de lecture | Les services appellent `getDb()` eux-mêmes ; `app` importe les services | Comme A, la règle étant décrite dans la configuration d'un outil |
| Complexité | 🟢 ~30 lignes, déjà écrites (PR #17) | 🟠 10 services à modifier, signature double (avec ou sans transaction) | 🟠 Nouvelle dépendance et sa configuration |
| Testabilité | 🟢 Services inchangés, `db` injecté | 🔴 Instance globale dans les services : plus de transaction de test injectée | 🟢 |
| Cohérence avec l'existant | 🟢 Même schéma que `actionProtegee()` | 🔴 Deux styles de service (écriture avec `db` injecté, lecture sans) | 🟢 |
| Sécurité / chaîne | 🟢 Aucune dépendance ajoutée | 🟢 | 🟠 Nouvelle dépendance de dev : PR sensible, revue devsecops |
| Précision du contrôle | 🟢 `ts.preProcessFile` : imports réels, commentaires ignorés | 🟢 idem | 🟢 Résolution complète (tsconfig), dépendances transitives |
| Coût pour défaire | 🟢 Supprimer un fichier et rétablir les imports | 🟠 Refaire les signatures | 🟢 Retirer l'outil |
| Verdict | ✅ Retenue | ❌ Dégrade la testabilité pour éviter un fichier | ❌ Surdimensionné : 6 modules, 0 violation aujourd'hui (YAGNI) ; à reconsidérer si le tableau dépasse ~10 lignes ou si les contrôles transitifs deviennent nécessaires |

## Conséquences
**Positives** : plus aucun import de `server/db` depuis l'UI ; règle explicite pour les lectures ; tout le tableau de dépendances est contrôlé en CI, y compris le domaine, sans nouvelle dépendance.
**Négatives** : une ligne à ajouter dans `lectures.ts` pour chaque nouvelle lecture ; deux racines de composition à connaître ; le test d'architecture est du code maison à maintenir (résolution limitée à l'alias `@/` et aux chemins relatifs, contrôle des imports directs seulement, pas transitif).

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| `lectures.ts` grossit et accueille de la logique (requêtes, contrôles) | Règle : uniquement des `avecDb(…)` ; tout le reste va dans un service (point de revue tech lead) |
| Une page lit via `lectures.ts` sans `exigerSession()` (l'autorisation reste dans la page, comme avant) | Inchangé par cet ADR ; point de revue existant (ADR-0004). ⚠️ Hypothèse : risque faible (un seul compte, `proxy.ts` redirige sans cookie valide) |
| Contournement par un alias `tsconfig.json` non géré | Le test échoue sur tout spécifiant non relatif qui n'est ni `@/…` ni un paquet npm (fail closed) |
| Contournement transitif (un module autorisé à `app`, p. ex. `server/auth`, réexporte `server/db`) | Non détecté (contrôle direct seulement) ; point de revue tech lead ; l'option C le couvrirait si le cas apparaît |
| `lectures.ts` importé par un composant client | `import "server-only"` (erreur de build) + vérification par le test |

## Fonctions de contrôle
- `tests/unit/regle-dependance.test.ts` (projet Vitest `unit`, `npm test` en CI) : tableau de `docs/stack.md`, présence de `import "server-only"` dans `src/server/lectures.ts`.
- `tests/unit/actions-securite.test.ts` (inchangé) pour l'autre racine de composition.

## Sources
- API `ts.preProcessFile(sourceText, readImportFiles?, detectJavaScriptImports?)` : déclarée dans `node_modules/typescript/lib/typescript.d.ts` (TypeScript `^5`, déjà dépendance du projet). ⚠️ Hypothèse à confirmer par le test unitaire de détection : avec `detectJavaScriptImports = true`, `require(…)` et `import(…)` sont remontés dans les fichiers `.ts`/`.tsx`.
- Paquet `server-only` : déjà dépendance du projet, utilisé par `src/server/auth/dal.ts`.
- Pas de modèle de menaces devsecops requis : ni nouvelle exposition, ni nouveau flux, ni nouvelle donnée (refactorisation interne au serveur).
