# ADR-0004 — Session signée (jose) au lieu d'Auth.js

**Statut** : Accepté · Remplace la partie « authentification (Auth.js) » de l'[ADR-0001](0001-stack-technique.md) · **Date** : 2026-12-12 · **Accepté le** : 2026-12-13 (V1 en production)

## Contexte
US-10 : un seul compte (le gérant), connexion par identifiant et mot de passe, expiration après 8 h d'inactivité (RG-35). L'ADR-0001 prévoyait Auth.js avec le fournisseur Credentials.

## Attributs de qualité visés
| Attribut | Scénario |
|---|---|
| Sécurité | Une requête sans session valide n'atteint aucune donnée ni aucune Server Action métier (seules la connexion et la déconnexion, `src/server/actions/auth.ts`, sont publiques par conception) |
| Sécurité | Un essai de mot de passe coûte ≈ 250 ms côté serveur (bcrypt coût 12), que l'identifiant soit juste ou faux |
| Conformité fonctionnelle | Session expirée après 8 h sans requête, renouvelée à chaque requête |

## Décision
Session **sans état** : jeton JWT HS256 **signé** (non chiffré : il ne contient que l'identifiant) avec `jose`, stocké dans un cookie `httpOnly`, `SameSite=Lax`, `secure` en production (`NODE_ENV=production`, donc aussi sur les previews Vercel), renouvelé à chaque requête par `src/proxy.ts`. Le mot de passe est vérifié avec `bcryptjs`, contre un hash fourni par variable d'environnement (`AUTH_MOT_DE_PASSE_HASH_B64`, généré par `npm run auth:generer`). C'est le schéma décrit par la documentation Next.js 16 (*Authentication › Stateless sessions*).

## Options considérées
| Option | Verdict |
|---|---|
| Auth.js v5 + Credentials | ❌ Toujours en bêta ; le fournisseur Credentials y est secondaire ; dépendance lourde pour un seul compte |
| **jose + cookie signé** | ✅ Environ 100 lignes, testées, sans dépendance au fournisseur |
| Fournisseur externe (Clerk, Neon Auth…) | ❌ Service tiers inutile pour un seul utilisateur |

## Conséquences
**Positives** : simple, entièrement testé, aucune table utilisateur, et l'expiration après inactivité est maîtrisée.
**Négatives** : pas de révocation de session côté serveur (changer `AUTH_SECRET` déconnecte tout le monde) ; un seul compte ; pas de réinitialisation de mot de passe (on régénère le hash).

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Attaque par force brute sur la page de connexion | **Engagé en V1** : bcrypt coût 12 (≈ 250 ms par essai), hash toujours calculé et identifiant comparé en temps constant. **Cible (non engagée en V1)** : règle de limitation de débit du pare-feu Vercel sur `/connexion` ; non configurée à ce jour, tracée dans `docs/dette.md` (devsecops) |
| Server Action ou lecture appelée sans passer par le proxy | `exigerSession()` en tête de chaque action (via `actionProtegee()`) et de chaque page ou composant qui lit des données (`lireSession()` pour les éléments facultatifs du gabarit) ; le proxy n'est qu'un contrôle optimiste |
| Redirection ouverte via `?depuis=` | `destinationSure()` n'accepte que les chemins internes (tests unitaires) |
| Secrets `AUTH_*` partagés entre Production et Preview | Dette 🟠 ouverte (`docs/dette.md`), confiée au devsecops : secret distinct par environnement |
| ⚠️ Écart de processus : l'ADR ajoute une exposition (page de connexion, cookie de session) sans modèle de menaces dans `docs/securite/menaces/` | Modèle de menaces rétroactif de l'authentification à produire par le **devsecops** |
| Passage à plusieurs utilisateurs (SaaS) | Nouvel ADR : table `utilisateur` + rôles, ou fournisseur dédié |

## Fonctions de contrôle
- `tests/unit/auth.test.ts` : jeton (signature, expiration), identifiants, `destinationSure()`.
- `tests/unit/actions-securite.test.ts` et `tests/unit/action-protegee.test.ts` : toute Server Action métier passe par `actionProtegee()`, qui exige la session ; seule exception listée dans le test : `auth.ts` (connexion, déconnexion).
- `src/server/auth/config.ts` : la configuration est validée à la première utilisation (`configAuth()`, appelée par `proxy.ts` et `dal.ts`), pas au démarrage. Si `AUTH_SECRET` fait moins de 32 caractères ou si le hash n'est pas un hash bcrypt valide, le processus démarre mais **toute requête échoue** avec une erreur explicite.
- Preview fonctionnelle (`docs/stack.md`) : une page protégée sans session redirige vers `/connexion`.

## Sources
- Documentation Next.js 16 installée, *Authentication › Stateless Sessions* (bibliothèque `jose`, cookie `httpOnly` / `sameSite`) : `node_modules/next/dist/docs/app/guides/authentication.md`.
