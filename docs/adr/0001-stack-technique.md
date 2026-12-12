# ADR-0001 — Stack technique : Next.js full-stack + PostgreSQL

**Statut** : Proposé · **Date** : 2026-12-12

## Contexte
Application de gestion de stock pour un seul gérant, avec plusieurs lieux et un stock valorisé. Front Next.js imposé. Projet perso : budget nul, un seul développeur. Les exigences de la spec imposent des transactions multi-lignes (transfert, annulation), une protection contre les accès concurrents et une arithmétique décimale exacte.

## Décision
Un **monolithe Next.js** (App Router, TypeScript strict), avec la logique métier isolée dans `src/domain` et `src/server/services`. Accès à **PostgreSQL** via **Prisma**. Authentification Auth.js (Credentials, un seul compte). Hébergement **Vercel + Neon**.

## Options considérées
| Option | Verdict |
|---|---|
| A. Next.js full-stack + PostgreSQL | ✅ Retenue : la plus simple, gratuite, transactionnelle, testable |
| B. Next.js + API Spring Boot | ❌ Deux projets et deux langages : surdimensionné pour un seul utilisateur |
| C. Next.js + Supabase (RLS + RPC) | ❌ Logique métier en PL/pgSQL difficile à tester, dépendance au fournisseur |

## Conséquences
**Positives** : un seul déploiement, un seul langage, coût nul, déploiement de prévisualisation à chaque PR, domaine extractible en API plus tard.
**Négatives** : TypeScript et Next.js à maîtriser (moins familiers que Spring) ; les Server Actions exigent une rigueur de sécurité (auth et validation à chaque appel) ; Prisma est moins souple que du SQL brut pour les verrous (on utilise `$queryRaw` pour `FOR UPDATE`).

## Risques et mitigations
| Risque | Mitigation |
|---|---|
| Server Action appelée sans authentification | Helper `withAuth()` obligatoire et vérifié en revue par le tech lead |
| Base Neon gratuite mise en veille, d'où une latence au réveil | Acceptable pour un seul utilisateur ; à surveiller |
| Dépendance à Vercel | Next.js en `output: standalone` : déploiement Docker possible sans réécriture |
