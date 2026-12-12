# ADR-0004 — Session signée (jose) au lieu d'Auth.js

**Statut** : Proposé (modifie ADR-0001) · **Date** : 2026-12-12

## Contexte
US-10 : un seul compte (le gérant), connexion par identifiant et mot de passe, expiration après 8 h d'inactivité. L'ADR-0001 prévoyait Auth.js avec le fournisseur Credentials.

## Décision
Session **sans état** : jeton JWT HS256 signé avec `jose`, stocké dans un cookie `httpOnly`, `secure` et `SameSite=Lax`, renouvelé à chaque requête par `src/proxy.ts`. Le mot de passe est vérifié avec `bcryptjs`, contre un hash fourni par variable d'environnement. C'est le schéma recommandé par la documentation Next.js 16 (*Authentication › Stateless sessions*).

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
| Attaque par force brute sur la page de connexion | bcrypt coût 12 (≈ 250 ms par essai) ; à compléter par une règle de limitation de débit du pare-feu Vercel sur `/connexion` |
| Server Action appelée sans passer par le proxy | `exigerSession()` en tête de chaque action et de chaque lecture de données |
| Redirection ouverte via `?depuis=` | `destinationSure()` n'accepte que les chemins internes (tests unitaires) |
| Passage à plusieurs utilisateurs (SaaS) | Nouvel ADR : table `utilisateur` + rôles, ou fournisseur dédié |
