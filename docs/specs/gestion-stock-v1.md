# Gestion de stock — Spécification fonctionnelle V1

> Rédigée par l'agent **analyste-fonctionnel** · Statut : à valider

## 1. Reformulation

**Qui** : le gérant d'un commerce de quincaillerie, menuiserie, jardinage et outillage, réparti sur plusieurs lieux de stockage.
**Quoi** : suivre en temps réel les quantités et la valeur du stock par article et par lieu, enregistrer les entrées, les sorties et les transferts, et être alerté quand un article passe sous son seuil.
**Pourquoi** : éviter les ruptures, connaître la valeur immobilisée en stock et savoir à tout moment où se trouve chaque article.

**Périmètre V1** : lieux, articles, mouvements (entrée, sortie, transfert, annulation), consultation du stock et de sa valeur, historique, alertes de seuil.
**Hors V1** : fournisseurs et bons de commande, inventaire physique, ventes et caisse, multi-utilisateurs avec rôles, codes-barres.

## 2. Hypothèses (à valider)

- ⚠️ Hypothèse H1 : un seul utilisateur, le gérant. Pas de gestion de rôles.
- ⚠️ Hypothèse H2 : les articles se gèrent dans différentes unités : pièce, mètre, kg, litre, lot. Les quantités peuvent être décimales (ex. 2,5 m de câble, 1,2 kg de clous).
- ⚠️ Hypothèse H3 : la valeur du stock est calculée au **coût moyen pondéré** (CMP) par article, tous lieux confondus. Chaque entrée met le CMP à jour ; les sorties et les transferts sont valorisés au CMP du moment.
- ⚠️ Hypothèse H4 : le seuil d'alerte est défini **par article et par lieu**.
- ⚠️ Hypothèse H5 : un mouvement enregistré ne se modifie ni ne se supprime. Une erreur se corrige par une **annulation**, qui crée le mouvement inverse.
- ⚠️ Hypothèse H6 : le stock d'un article dans un lieu ne peut jamais être négatif.
- ⚠️ Hypothèse H7 : la monnaie est le dirham (MAD), avec 2 décimales.

## 3. Récapitulatif des stories

| ID | Titre | Priorité | Taille |
|---|---|---|---|
| US-01 | Gérer les lieux de stockage | Must | S |
| US-02 | Gérer le catalogue d'articles | Must | M |
| US-03 | Enregistrer une entrée en stock | Must | M |
| US-04 | Enregistrer une sortie de stock | Must | S |
| US-05 | Transférer du stock entre deux lieux | Must | M |
| US-06 | Annuler un mouvement | Should | S |
| US-07 | Consulter le stock et sa valeur | Must | M |
| US-08 | Consulter l'historique des mouvements | Should | S |
| US-09 | Définir des seuils et voir les alertes | Must | M |
| US-10 | Accéder à l'application de façon sécurisée | Should | S |

---

## US-01 — Gérer les lieux de stockage

**En tant que** gérant, **je veux** créer, renommer et désactiver mes lieux de stockage, **afin de** savoir où se trouve chaque article.

**Règles de gestion**
- RG-01 : un lieu a un nom unique (sans tenir compte des majuscules), obligatoire, de 50 caractères au plus.
- RG-02 : un lieu ne peut être désactivé que si son stock est à zéro pour tous les articles.
- RG-03 : un lieu désactivé n'est plus proposé pour les nouveaux mouvements, mais reste visible dans l'historique.

**Critères d'acceptation**
```gherkin
Scénario: Création d'un lieu
  Étant donné aucun lieu nommé "Dépôt Nord"
  Quand je crée le lieu "Dépôt Nord"
  Alors le lieu "Dépôt Nord" apparaît dans la liste des lieux actifs

Scénario: Nom déjà utilisé
  Étant donné un lieu "Magasin"
  Quand je crée un lieu "magasin"
  Alors la création est refusée avec le message "Ce lieu existe déjà"

Scénario: Désactivation refusée si du stock reste
  Étant donné le lieu "Dépôt Nord" contenant 5 marteaux
  Quand je désactive "Dépôt Nord"
  Alors la désactivation est refusée avec le message "Le lieu contient encore du stock"
```

**Hors périmètre** : adresse, plan du lieu, emplacements internes (allées, rayons).
**Priorité** : Must · **Taille** : S

---

## US-02 — Gérer le catalogue d'articles

**En tant que** gérant, **je veux** créer, modifier, rechercher et archiver des articles, **afin de** disposer d'un catalogue fiable.

**Règles de gestion**
- RG-04 : un article a une **référence** unique obligatoire, une **désignation** obligatoire, une **catégorie** (Quincaillerie, Menuiserie, Jardinage, Outillage) et une **unité** (pièce, mètre, kg, litre, lot).
- RG-05 : l'unité ne peut plus être modifiée une fois qu'un mouvement existe pour l'article.
- RG-06 : un article ne peut être archivé que si son stock est à zéro dans tous les lieux. Un article archivé n'est plus proposé pour les mouvements.
- RG-07 : la recherche porte sur la référence et la désignation, sans tenir compte des majuscules ni des accents.

**Critères d'acceptation**
```gherkin
Scénario: Création d'un article
  Quand je crée l'article "VIS-4x40" "Vis bois 4x40 (boîte de 200)", catégorie "Quincaillerie", unité "lot"
  Alors l'article apparaît dans le catalogue avec un stock de 0 dans tous les lieux

Scénario: Référence en double
  Étant donné l'article "VIS-4x40"
  Quand je crée un autre article avec la référence "VIS-4x40"
  Alors la création est refusée avec le message "Cette référence existe déjà"

Scénario: Changement d'unité interdit après un mouvement
  Étant donné l'article "CAB-2.5" avec au moins un mouvement
  Quand je change son unité de "mètre" à "pièce"
  Alors la modification est refusée

Scénario: Recherche insensible aux accents
  Étant donné l'article "Sécateur à lame franche"
  Quand je recherche "secateur"
  Alors l'article apparaît dans les résultats
```

**Hors périmètre** : photos, codes-barres, prix de vente, variantes (tailles, couleurs).
**Priorité** : Must · **Taille** : M

---

## US-03 — Enregistrer une entrée en stock

**En tant que** gérant, **je veux** enregistrer une réception de marchandise dans un lieu, avec son prix d'achat, **afin d'**augmenter le stock et d'en connaître la valeur.

**Règles de gestion**
- RG-08 : une entrée comprend un article, un lieu, une quantité strictement positive, un **prix d'achat unitaire** (positif ou nul), une date (par défaut aujourd'hui, jamais dans le futur) et un commentaire facultatif.
- RG-09 : les quantités acceptent 3 décimales au plus pour les unités mètre, kg et litre. Elles sont entières pour les unités pièce et lot.
- RG-10 : chaque entrée met à jour le CMP de l'article : `nouveau CMP = (stock total × ancien CMP + quantité reçue × prix d'achat) ÷ (stock total + quantité reçue)`, arrondi à 2 décimales.

**Critères d'acceptation**
```gherkin
Scénario: Entrée et mise à jour du coût moyen
  Étant donné l'article "MAR-500" avec 10 pièces au total, au CMP de 50,00 MAD
  Quand j'enregistre une entrée de 10 pièces à 60,00 MAD au "Magasin"
  Alors le stock total de "MAR-500" est de 20 pièces
  Et son CMP est de 55,00 MAD

Scénario: Quantité décimale sur un article à l'unité
  Étant donné l'article "MAR-500" dont l'unité est "pièce"
  Quand j'enregistre une entrée de 2,5
  Alors l'entrée est refusée avec le message "Quantité entière attendue"

Scénario: Date future
  Quand j'enregistre une entrée datée de demain
  Alors l'entrée est refusée
```

**Hors périmètre** : lien avec un fournisseur ou un bon de commande, frais de port.
**Dépendances** : US-01, US-02.
**Priorité** : Must · **Taille** : M

---

## US-04 — Enregistrer une sortie de stock

**En tant que** gérant, **je veux** enregistrer une sortie (vente, casse, usage interne) depuis un lieu, **afin que** le stock reflète la réalité.

**Règles de gestion**
- RG-11 : une sortie comprend un article, un lieu, une quantité strictement positive, un **motif** (Vente, Casse ou perte, Usage interne), une date et un commentaire facultatif.
- RG-12 : la quantité sortie ne peut pas dépasser le stock disponible de l'article dans ce lieu (H6).
- RG-13 : la sortie est valorisée au CMP du moment. Elle ne modifie pas le CMP.

**Critères d'acceptation**
```gherkin
Scénario: Sortie nominale
  Étant donné 20 pièces de "MAR-500" au "Magasin"
  Quand j'enregistre une sortie de 3 pièces, motif "Vente"
  Alors le stock de "MAR-500" au "Magasin" est de 17 pièces

Scénario: Sortie du stock exact
  Étant donné 3 pièces de "MAR-500" au "Magasin"
  Quand j'enregistre une sortie de 3 pièces
  Alors le stock de "MAR-500" au "Magasin" est de 0

Scénario: Stock insuffisant
  Étant donné 2 pièces de "MAR-500" au "Magasin"
  Quand j'enregistre une sortie de 3 pièces
  Alors la sortie est refusée avec le message "Stock insuffisant : 2 disponibles"
```

**Dépendances** : US-03.
**Priorité** : Must · **Taille** : S

---

## US-05 — Transférer du stock entre deux lieux

**En tant que** gérant, **je veux** déplacer une quantité d'un lieu vers un autre en une seule opération, **afin de** réapprovisionner un lieu sans fausser le stock total.

**Règles de gestion**
- RG-14 : un transfert comprend un article, un lieu de départ, un lieu d'arrivée différent, une quantité strictement positive et une date.
- RG-15 : le transfert ne peut pas dépasser le stock disponible au départ.
- RG-16 : le transfert est indivisible : soit le départ et l'arrivée sont tous deux enregistrés, soit aucun.
- RG-17 : le stock total et la valeur totale de l'article ne changent pas.

**Critères d'acceptation**
```gherkin
Scénario: Transfert nominal
  Étant donné 10 pièces de "MAR-500" au "Dépôt Nord" et 2 au "Magasin"
  Quand je transfère 5 pièces du "Dépôt Nord" vers le "Magasin"
  Alors le "Dépôt Nord" contient 5 pièces et le "Magasin" 7 pièces
  Et le stock total de "MAR-500" reste de 12 pièces

Scénario: Même lieu
  Quand je transfère de "Magasin" vers "Magasin"
  Alors le transfert est refusé

Scénario: Stock insuffisant au départ
  Étant donné 1 pièce de "MAR-500" au "Dépôt Nord"
  Quand je transfère 5 pièces du "Dépôt Nord" vers le "Magasin"
  Alors le transfert est refusé et aucun stock n'est modifié
```

**Dépendances** : US-01, US-03.
**Priorité** : Must · **Taille** : M

---

## US-06 — Annuler un mouvement

**En tant que** gérant, **je veux** annuler un mouvement saisi par erreur, **afin de** corriger le stock tout en gardant une trace.

**Règles de gestion**
- RG-18 : l'annulation crée un mouvement inverse lié au mouvement d'origine. Le mouvement d'origine est marqué « Annulé » et n'est jamais supprimé (H5).
- RG-19 : un mouvement ne peut être annulé qu'une seule fois. Une annulation ne peut pas elle-même être annulée.
- RG-20 : l'annulation d'une entrée est refusée si elle rend le stock d'un lieu négatif.
- RG-21 : l'annulation d'une entrée recalcule le CMP **exactement** comme si l'entrée n'avait pas eu lieu. Elle n'est donc possible que si **aucune sortie** (non annulée) de l'article n'a eu lieu depuis cette entrée, dans aucun lieu, car le CMP est commun (H3). Sinon, elle est refusée, et le gérant corrige par une sortie « Casse ou perte ». *(Décision du PO, 13/12/2026 : option B, plutôt qu'une approximation de la valeur.)*
- RG-22 : l'annulation d'un transfert annule ses deux côtés en même temps.

**Critères d'acceptation**
```gherkin
Scénario: Annulation d'une sortie
  Étant donné une sortie de 3 pièces de "MAR-500" au "Magasin"
  Quand j'annule cette sortie
  Alors le stock du "Magasin" augmente de 3 pièces
  Et la sortie d'origine est marquée "Annulé"

Scénario: Annulation d'une entrée déjà consommée (RG-21)
  Étant donné une entrée de 10 pièces au "Magasin", suivie d'une sortie de 8 pièces
  Quand j'annule l'entrée
  Alors l'annulation est refusée avec le message "Annulation impossible : des sorties ont eu lieu depuis cette entrée"

Scénario: Annulation d'une entrée dont le stock a été déplacé (RG-20)
  Étant donné une entrée de 10 pièces au "Magasin", suivie d'un transfert de 8 pièces vers le "Dépôt Nord"
  Quand j'annule l'entrée
  Alors l'annulation est refusée avec le message "Stock insuffisant pour annuler"

Scénario: Double annulation
  Étant donné un mouvement déjà annulé
  Quand je l'annule à nouveau
  Alors l'action est refusée
```

**Dépendances** : US-03, US-04, US-05.
**Priorité** : Should · **Taille** : S

---

## US-07 — Consulter le stock et sa valeur

**En tant que** gérant, **je veux** voir le stock par article et par lieu, avec sa valeur, **afin de** piloter mon activité.

**Règles de gestion**
- RG-23 : la vue « Stock » affiche, pour chaque article : la référence, la désignation, la catégorie, la quantité dans chaque lieu, la quantité totale, le CMP et la **valeur** (quantité totale × CMP).
- RG-24 : un tableau de bord affiche la valeur totale du stock, la valeur par lieu, la valeur par catégorie et le nombre d'articles en alerte.
- RG-25 : on peut filtrer par lieu, par catégorie et par texte (même règle que RG-07), et trier par valeur ou par quantité.
- RG-26 : les articles archivés sont masqués par défaut.

**Critères d'acceptation**
```gherkin
Scénario: Valeur d'un article
  Étant donné 12 pièces de "MAR-500" au CMP de 55,00 MAD
  Quand je consulte le stock
  Alors la valeur de "MAR-500" affichée est de 660,00 MAD

Scénario: Valeur totale cohérente
  Quand je consulte le tableau de bord
  Alors la valeur totale est égale à la somme des valeurs par lieu
  Et égale à la somme des valeurs par catégorie

Scénario: Filtre par lieu
  Quand je filtre sur "Dépôt Nord"
  Alors seuls les articles ayant du stock au "Dépôt Nord" sont affichés
```

**Hors périmètre** : export Excel ou PDF, graphiques d'évolution dans le temps.
**Priorité** : Must · **Taille** : M

---

## US-08 — Consulter l'historique des mouvements

**En tant que** gérant, **je veux** consulter tous les mouvements, **afin de** comprendre l'évolution de mon stock.

**Règles de gestion**
- RG-27 : l'historique affiche la date, le type (Entrée, Sortie, Transfert, Annulation), l'article, le ou les lieux, la quantité, la valeur, le motif, le commentaire et le statut.
- RG-28 : il est trié du plus récent au plus ancien, et filtrable par période, article, lieu et type.

**Critères d'acceptation**
```gherkin
Scénario: Filtre par article et période
  Étant donné des mouvements sur "MAR-500" et sur "VIS-4x40" en novembre et en décembre
  Quand je filtre sur "MAR-500" en décembre
  Alors seuls les mouvements de "MAR-500" en décembre sont affichés

Scénario: Traçabilité d'une annulation
  Étant donné une sortie annulée
  Quand je consulte l'historique
  Alors la sortie apparaît avec le statut "Annulé", liée à son mouvement d'annulation
```

**Priorité** : Should · **Taille** : S

---

## US-09 — Définir des seuils et voir les alertes

**En tant que** gérant, **je veux** fixer un seuil minimum par article et par lieu, et voir les articles en dessous, **afin de** réapprovisionner à temps.

**Règles de gestion**
- RG-29 : le seuil est facultatif et positif ou nul. Sans seuil, il n'y a pas d'alerte (H4).
- RG-30 : un article est **en alerte** dans un lieu quand son stock y est **inférieur ou égal** au seuil.
- RG-31 : la liste « À réapprovisionner » affiche l'article, le lieu, le stock, le seuil et la quantité manquante (seuil − stock).
- RG-32 : le tableau de bord et le menu affichent le nombre d'alertes en cours.
- RG-33 : l'alerte disparaît dès que le stock repasse au-dessus du seuil.

**Critères d'acceptation**
```gherkin
Scénario: Passage en alerte
  Étant donné un seuil de 5 pour "MAR-500" au "Magasin" et un stock de 6
  Quand j'enregistre une sortie de 1 pièce
  Alors "MAR-500 / Magasin" apparaît dans la liste "À réapprovisionner"

Scénario: Fin d'alerte
  Étant donné "MAR-500 / Magasin" en alerte avec un stock de 5 pour un seuil de 5
  Quand j'enregistre une entrée de 1 pièce
  Alors "MAR-500 / Magasin" n'est plus en alerte

Scénario: Pas de seuil
  Étant donné "VIS-4x40" sans seuil au "Magasin" et un stock de 0
  Alors "VIS-4x40 / Magasin" n'est pas en alerte
```

**Hors périmètre V1** : notifications par e-mail ou SMS, commande automatique.
**Dépendances** : US-07.
**Priorité** : Must · **Taille** : M

---

## US-10 — Accéder à l'application de façon sécurisée

**En tant que** gérant, **je veux** que l'application soit protégée par un identifiant et un mot de passe, **afin que** personne d'autre ne voie ni ne modifie mon stock.

**Règles de gestion**
- RG-34 : toutes les pages exigent d'être connecté.
- RG-35 : la session expire après 8 heures d'inactivité.

**Critères d'acceptation**
```gherkin
Scénario: Accès sans connexion
  Étant donné que je ne suis pas connecté
  Quand j'ouvre la page "Stock"
  Alors je suis redirigé vers la page de connexion

Scénario: Mauvais mot de passe
  Quand je me connecte avec un mot de passe erroné
  Alors l'accès est refusé avec un message qui ne précise pas lequel des deux champs est faux
```

**Priorité** : Should · **Taille** : S

---

## 4. Questions ouvertes

1. Le CMP doit-il être calculé tous lieux confondus (H3), ou séparément pour chaque lieu ?
2. Le seuil doit-il être fixé par article et par lieu (H4), ou seulement par article (tous lieux confondus) ?
3. Combien d'articles et de lieux environ ? Cela conditionne la recherche et la pagination.
4. L'application sera-t-elle utilisée sur mobile, en magasin ? Cela conditionne l'ergonomie de saisie.
6. Peut-on renommer un lieu désactivé ? (actuellement autorisé — remonté par la revue tech lead)
5. Faut-il pouvoir saisir des mouvements à une date passée ? Si oui, jusqu'à quand ? Cela a un impact sur le calcul du CMP.

## 5. Risques fonctionnels

- **CMP faussé** par des saisies antidatées ou des annulations d'entrées anciennes : il faut une règle claire sur les dates.
- **Écart avec le stock physique** sans module inventaire en V1 : le gérant n'aura que la sortie « Casse ou perte » pour corriger. Il faut prévoir l'inventaire en V2.
- **Erreurs d'unité** (mètre ou pièce) à la création d'un article : RG-05 bloque le changement après le premier mouvement.

## 6. Prochaine étape

Valider les hypothèses H1 à H7 et les questions ouvertes, puis passer la main à l'agent **architecte-solution** (Next.js) pour la base de données, le modèle de données et le traitement indivisible des transferts.
