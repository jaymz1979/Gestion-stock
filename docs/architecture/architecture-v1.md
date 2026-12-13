# Gestion de stock — Architecture V1

> Rédigée par l'agent **architecte-solution** · Entrée : `docs/specs/gestion-stock-v1.md` (hypothèses H1 à H7 validées)

## 1. Contraintes et hypothèses

| Sujet | Valeur retenue |
|---|---|
| Utilisateurs | 1 gérant (H1) |
| Front imposé | Next.js |
| Contexte | Projet perso : budget ≈ 0 €, 1 développeur, time-to-market court |
| Volumétrie | ⚠️ Hypothèse : moins de 5 000 articles, moins de 20 lieux, moins de 500 mouvements par jour |
| Disponibilité | ⚠️ Hypothèse : best effort, pas de SLA. La perte de données est inacceptable, une coupure de quelques minutes acceptable |
| Dates de mouvement | ⚠️ Hypothèse (Q5) : **pas de saisie antidatée en V1**. Un mouvement est daté du moment où il est saisi. Cela supprime le risque de recalcul du CMP dans le passé |
| Usage mobile | ⚠️ Hypothèse (Q4) : saisie possible sur smartphone, donc interface responsive |

Exigences structurantes tirées de la spec :

1. **Atomicité** : un transfert ou une annulation modifie plusieurs lignes en une seule opération (RG-16, RG-22).
2. **Concurrence** : deux sorties simultanées ne doivent jamais rendre un stock négatif (H6, RG-12).
3. **Précision** : quantités à 3 décimales, montants à 2 décimales, sans erreur d'arrondi (H2, H7).
4. **Traçabilité** : les mouvements ne sont jamais modifiés ni supprimés (H5).

→ Ces exigences imposent une **base relationnelle transactionnelle** et l'arithmétique décimale. Les nombres flottants JavaScript (`number`) sont exclus pour les quantités et les montants.

## 2. Options

| Critère | **A. Next.js full-stack + PostgreSQL** | B. Next.js + API Spring Boot + PostgreSQL | C. Next.js + Supabase (BaaS) |
|---|---|---|---|
| Principe | Un seul projet Next.js : pages, Server Actions, logique métier et accès BDD via ORM | Next.js pour l'UI, API REST Java séparée pour le métier | UI Next.js, base, auth et règles dans Supabase (fonctions SQL et RLS) |
| Complexité | 🟢 1 projet, 1 langage | 🔴 2 projets, 2 langages, contrat d'API à maintenir | 🟠 Règles métier dispersées entre SQL et TypeScript |
| Coût | 🟢 Gratuit (Vercel + Neon, offres gratuites) | 🟠 Hébergement Java payant ou contraint | 🟢 Offre gratuite (projet mis en pause si inactif) |
| Transactions / verrous | 🟢 Transactions ORM + `SELECT … FOR UPDATE` | 🟢 `@Transactional` (point fort Spring) | 🟠 Obligation de passer par des fonctions SQL (RPC) |
| Testabilité du métier | 🟢 Domaine TypeScript pur, testé avec Vitest | 🟢 JUnit | 🔴 Logique en PL/pgSQL, difficile à tester |
| Sécurité | 🟢 Tout côté serveur, aucune clé de base exposée | 🟢 | 🟠 La clé est exposée au client, donc RLS obligatoire et sans faille |
| Time-to-market | 🟢 Le plus court | 🔴 Le plus long | 🟢 Court |
| Réversibilité | 🟢 PostgreSQL standard, domaine isolé et extractible en API plus tard | 🟢 | 🟠 Dépendance à Supabase (auth, RPC) |
| Courbe d'apprentissage | 🟠 TypeScript et Next.js à maîtriser | 🟢 Ta zone de confort Java | 🟠 |

## 3. Recommandation : option A

**On gagne** : un seul déploiement, un seul langage, le coût minimal, des transactions SQL classiques, et un domaine métier testable isolé dans `src/domain`.
**On perd** : le confort de Spring (`@Transactional`, Bean Validation). On le compense par l'ORM, Zod et une couche « service » explicite. L'option B est surdimensionnée pour un seul utilisateur.
**Porte de sortie** : le domaine ne dépend pas de Next.js. Si l'application devient un SaaS multi-clients, on pourra l'extraire en API.

Détail : voir [ADR-0001](../adr/0001-stack-technique.md) et [ADR-0002](../adr/0002-valorisation-et-concurrence.md).

## 4. Stack retenue

| Couche | Choix | Raison |
|---|---|---|
| Framework | Next.js (App Router, dernière version stable), TypeScript strict | Imposé ; Server Components et Server Actions |
| UI | Tailwind CSS + shadcn/ui | Rapide, responsive, composants accessibles |
| Validation | Zod | Schémas partagés entre formulaires et serveur |
| ORM | Prisma | Migrations versionnées, type `Decimal`, transactions interactives |
| Base | PostgreSQL (Neon en production, Docker en local) | Transactions, `NUMERIC`, verrous de ligne |
| Auth | Auth.js, fournisseur Credentials, 1 compte (hash bcrypt en variable d'environnement) | US-10, sans table utilisateur en V1 |
| Décimaux | `decimal.js` (via `Prisma.Decimal`) | Aucun flottant pour les quantités et les montants |
| Tests | Vitest (domaine et services) + PostgreSQL de test via Docker ; Playwright (parcours clés) | |
| Hébergement | Vercel + Neon | Gratuit, déploiement automatique à chaque push |
| CI | GitHub Actions : lint, typecheck, tests, `prisma migrate deploy` | |

## 5. Vue C4 — conteneurs

```mermaid
flowchart LR
  G[Gérant<br/>navigateur / mobile] -->|HTTPS| N
  subgraph Vercel
    N[Next.js<br/>UI + Server Actions]
    D[Domaine & services<br/>src/domain, src/server]
    N --> D
  end
  D -->|Prisma, TLS| P[(PostgreSQL<br/>Neon)]
```

## 6. Modèle de données

```mermaid
erDiagram
  LIEU ||--o{ STOCK : contient
  ARTICLE ||--o{ STOCK : "est stocké"
  ARTICLE ||--o{ MOUVEMENT : concerne
  LIEU ||--o{ MOUVEMENT : "source / destination"
  MOUVEMENT |o--o| MOUVEMENT : "annule"

  LIEU {
    uuid id PK
    text nom "unique, insensible à la casse"
    bool actif
  }
  ARTICLE {
    uuid id PK
    text reference "unique"
    text designation
    enum categorie "QUINCAILLERIE, MENUISERIE, JARDINAGE, OUTILLAGE"
    enum unite "PIECE, LOT, METRE, KG, LITRE"
    numeric quantite_totale "14,3"
    numeric valeur_totale "16,4"
    bool archive
    int version "verrou optimiste UI"
  }
  STOCK {
    uuid article_id PK
    uuid lieu_id PK
    numeric quantite "14,3, CHECK >= 0"
    numeric seuil "14,3, nullable"
  }
  MOUVEMENT {
    uuid id PK
    enum type "ENTREE, SORTIE, TRANSFERT, ANNULATION"
    uuid article_id FK
    uuid lieu_source_id FK "nullable"
    uuid lieu_dest_id FK "nullable"
    numeric quantite "14,3, > 0"
    numeric prix_unitaire "14,4, coût appliqué"
    numeric valeur "16,4"
    enum motif "VENTE, CASSE_PERTE, USAGE_INTERNE, nullable"
    text commentaire
    enum statut "ACTIF, ANNULE"
    uuid annule_mouvement_id FK "unique, nullable"
    uuid idempotency_key "unique"
    timestamptz cree_le
  }
```

Points clés :
- **Le CMP n'est pas stocké.** On stocke `quantite_totale` et `valeur_totale` par article, et le CMP vaut `valeur_totale ÷ quantite_totale`. Ce choix évite la dérive d'arrondi (voir ADR-0002).
- **Garde-fou en base** : la contrainte `CHECK (quantite >= 0)` sur `STOCK` protège même en cas de bug applicatif.
- `annule_mouvement_id UNIQUE` interdit une double annulation au niveau de la base (RG-19).
- `idempotency_key UNIQUE` empêche un double clic ou un rejeu réseau de créer deux mouvements.
- Pour la recherche sans accents (RG-07), on utilise l'extension `unaccent` avec un index `pg_trgm` sur la référence et la désignation.
- La quantité par article et par lieu est **dénormalisée** dans `STOCK` pour une lecture en O(1). La source de vérité reste `MOUVEMENT`, et un script de contrôle vérifie que la somme des mouvements égale le contenu de `STOCK`.

## 7. Séquence type : transfert (RG-14 à RG-17)

```mermaid
sequenceDiagram
  actor G as Gérant
  participant UI as Formulaire (Client)
  participant SA as Server Action
  participant S as MouvementService
  participant DB as PostgreSQL
  G->>UI: Transférer 5 MAR-500 Dépôt→Magasin
  UI->>SA: {articleId, source, dest, qte:"5", idempotencyKey}
  SA->>SA: auth() + Zod (qte décimale, source ≠ dest)
  SA->>S: transferer(cmd)
  S->>DB: BEGIN
  S->>DB: SELECT article FOR UPDATE
  S->>DB: SELECT stock(source) FOR UPDATE
  alt stock < 5
    S-->>SA: Erreur métier STOCK_INSUFFISANT
    S->>DB: ROLLBACK
  else
    S->>DB: UPDATE stock source -5 / dest +5 (upsert)
    S->>DB: INSERT mouvement TRANSFERT (valeur = 5 × CMP)
    S->>DB: COMMIT
  end
  SA-->>UI: Résultat typé {ok | erreur}
  UI->>UI: revalidatePath + toast
```

## 8. Transversal

| Sujet | Décision |
|---|---|
| **Sécurité** | Toutes les routes sont protégées par le middleware Auth.js. Chaque Server Action revérifie `auth()`, car les Server Actions sont des endpoints publics. Validation Zod côté serveur, obligatoire même si le client valide déjà. Secrets en variables d'environnement uniquement. Headers de sécurité (CSP) |
| **Erreurs** | Les erreurs métier sont typées (`STOCK_INSUFFISANT`, `REFERENCE_DUPLIQUEE`, …) et renvoyées comme résultat, pas comme exception, avec un message lisible pour l'UI. Les erreurs techniques sont journalisées, et l'utilisateur voit un message générique |
| **Idempotence** | `idempotencyKey` (UUID) générée à l'ouverture du formulaire et protégée par une contrainte unique en base |
| **Concurrence** | Verrou pessimiste `FOR UPDATE` sur l'article et le stock concerné, plus la contrainte `CHECK` en filet de sécurité (ADR-0002) |
| **Observabilité** | Logs JSON structurés (pino) avec l'action, l'article et la durée ; logs Vercel ; Sentry (offre gratuite) pour les erreurs. Pas d'APM en V1 |
| **Données** | Sauvegarde automatique Neon avec restauration à un instant donné (*point-in-time restore*). Export `pg_dump` hebdomadaire par GitHub Action |
| **Déploiement** | Chaque PR a un déploiement de prévisualisation Vercel avec une branche de base Neon. La fusion dans `main` déclenche `prisma migrate deploy` puis le déploiement en production |
| **Rollback** | Rollback instantané Vercel vers le déploiement précédent. Migrations **uniquement additives** (expand / contract), pour que la version N-1 reste compatible avec le schéma N |

## 9. Structure du projet

```
src/
  app/                    # routes Next.js (UI uniquement) : connexion, (application)/stock, articles, lieux,
                          # entrees, sorties, transferts, historique, alertes
  components/             # composants partagés ; ui/ = design system
  domain/                 # règles pures (zod, decimal.js seulement) : CMP, validations, types, Resultat
  server/
    actions/              # Server Actions = adaptateurs fins via actionProtegee() (auth + Zod + getDb() + service)
    lectures.ts           # lectures des pages : lie getDb() aux services de lecture (server-only, ADR-0005)
    services/             # orchestration et transactions ; reçoivent db en paramètre (mouvements/ : un fichier par cas d'usage)
    db/                   # client Drizzle (getDb), schéma, traduction des erreurs PostgreSQL
    auth/                 # session (jose), DAL exigerSession()/lireSession(), routes
  proxy.ts                # contrôle optimiste de session et renouvellement du cookie
tests/ unit/, integration/
```

Règle de dépendance (ADR-0005) : écriture `app → server/actions → server/services → domain`, lecture `app → server/lectures → server/services → domain`. Seules les racines de composition (`server/actions`, `server/lectures.ts`) et les services importent `server/db` ; `app` et `components` n'importent ni `server/db` ni `server/services` ; le domaine n'importe rien d'autre que `zod` et `decimal.js`. Le tableau complet et l'outil qui la vérifie en CI (`tests/unit/regle-dependance.test.ts`) sont dans [`docs/stack.md`](../stack.md) (section « Couches et règle de dépendance »).

## 10. Points d'attention

**Pour le développeur**
1. Aucun `number` pour les quantités et les montants : utiliser `Decimal` de bout en bout, et les sérialiser en `string` entre le serveur et le client.
2. Toute écriture de stock passe par `MouvementService` dans `prisma.$transaction`, avec le verrou dans un ordre fixe : **l'article d'abord, puis les lignes `STOCK` par `lieu_id` croissant**. Cet ordre évite les interblocages (deadlocks).
3. Il faut écrire en premier le test de concurrence : deux sorties simultanées de 3 sur un stock de 5, et une seule doit réussir.
4. L'arrondi s'applique uniquement à l'affichage (CMP et montants à 2 décimales), jamais au stockage.

**Pour le tech lead**
1. Vérifier dans chaque Server Action la présence de `auth()` et de la validation Zod.
2. Vérifier qu'aucune requête N+1 ne se glisse dans la vue Stock : il faut une seule requête agrégée par page, paginée.
3. Vérifier que les migrations sont additives et qu'il n'y a aucun `UPDATE` ni `DELETE` sur `MOUVEMENT`, hormis le passage du statut à `ANNULE`.

## 11. Écart à remonter à l'analyste fonctionnel

- **RG-10** : la spec arrondit le CMP à 2 décimales à chaque entrée. L'architecture stocke la valeur totale à 4 décimales et n'arrondit le CMP qu'à l'affichage. Le résultat affiché est identique, mais sans dérive cumulée. **Proposition** : reformuler RG-10 dans ce sens.
- **RG-21** : « recalculer le CMP comme si l'entrée n'avait pas eu lieu » n'est exact que s'il n'y a eu aucune sortie entre l'entrée et son annulation. **Proposition** : retirer de la valeur totale `quantité × prix` de l'entrée annulée, et l'accepter comme approximation (voir ADR-0002).

## 12. Évolutions depuis la première version

- **ORM** : Drizzle remplace Prisma (voir [ADR-0003](../adr/0003-drizzle-au-lieu-de-prisma.md)). Dans ce document, « Prisma » se lit désormais « Drizzle ».
- **UI** : Tailwind seul pour US-01 et US-02 ; shadcn/ui sera introduit si le besoin de composants riches apparaît.
- **Server Actions** : toutes construites avec `actionProtegee()` (pattern *Decorator*), qui impose l'authentification, journalise les erreurs techniques et renvoie un message neutre. Un test d'architecture (`tests/unit/actions-securite.test.ts`) échoue si une action y échappe.
- **Types du domaine** : `Lieu` et `Article` sont définis dans `src/domain` ; les services convertissent les lignes de base via un *mapper*. L'UI ne dépend plus du schéma Drizzle.
- **Verrou optimiste** : `version` est contrôlée à chaque modification d'article (`CONFLIT_VERSION`).
- **Mouvements, un service par cas d'usage** (`src/server/services/mouvements/`) : `entree.ts`, `sortie.ts`, et `commun.ts` qui factorise les verrous (ordre fixe : article → lieu → stock) et l'idempotence générique (`executerIdempotent`). Les cas d'usage suivants (transfert, annulation) s'y ajoutent sans modifier l'existant (OCP).
- **Valeur d'une sortie** : quantité × CMP, arrondie à 4 décimales (précision de stockage) et retirée telle quelle de la valeur de l'article ; la valeur est forcée à 0 quand le stock tombe à 0 (ADR-0002).
- **Annulation (US-06)** : un mouvement inverse lié (`annule_mouvement_id`), jamais de suppression ; une stratégie d'inversion par type de mouvement. L'annulation d'une entrée est **exacte** et n'est autorisée que si aucune sortie non annulée de l'article n'a eu lieu depuis (ADR-0002, amendement du 13/12/2026).
- **Historique** : filtre de période converti en bornes horodatées (index utilisé), journée à l'heure du Maroc.
- **Lectures des pages, racine de composition (PR #17, [ADR-0005](../adr/0005-racine-de-composition-des-lectures.md))** : 8 fichiers de `src/app` et `src/components` importaient `server/db` pour passer `getDb()` aux services, contrairement à la règle de dépendance. `src/server/lectures.ts` (`server-only`) devient la racine de composition des lectures, symétrique de `actionProtegee()` pour les écritures : il lie `getDb()` aux services de lecture, qui gardent `db` en paramètre (testables avec la base d'intégration). La règle de dépendance passe d'une chaîne unique à deux chemins (écriture, lecture) et à un tableau d'imports interdits (§9, `docs/stack.md`), vérifié par `tests/unit/regle-dependance.test.ts` (extraction des imports par `ts.preProcessFile`). `app` et `components` n'importent ni `server/db` ni `server/services`.
