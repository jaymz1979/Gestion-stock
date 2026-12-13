#!/usr/bin/env python3
"""Contrôle visuel de l'interface : lancement, connexion de test, captures, débordement horizontal.

Outil du poste (Playwright Python + Chromium), pas une dépendance du projet.

    export CONTROLE_UI_MOT_DE_PASSE='un mot de passe de test (12 caractères min.)'
    python3 scripts/controle-ui.py --build --donnees-demo      # 1re fois
    python3 scripts/controle-ui.py                             # ensuite

Étapes :
1. génère des AUTH_* de test (scripts/generer-auth.mjs) à partir de CONTROLE_UI_MOT_DE_PASSE ;
   ils sont passés en variables d'environnement à `next start` et priment sur .env, qui n'est
   ni lu ni modifié (seul l'hôte de DATABASE_URL est vérifié pour --donnees-demo) ;
2. `npm run build` si --build, puis `next start -p 3100` (le port est libéré d'abord) ;
3. connexion par le formulaire ; --donnees-demo crée lieux, articles, entrées, un seuil et une
   sortie qui déclenche une alerte, via l'UI, et uniquement sur une base locale ;
4. chaque écran à 360, 390 et 1280 px, en clair et en sombre : capture pleine page dans
   --sortie (défaut /tmp/captures) et contrôle `scrollWidth <= clientWidth` à 360 px ;
   plus, sur téléphone, la vue écran du tableau de bord et le menu « Plus » ouvert ;
   à 360 px, chaque lien, bouton et champ visible doit mesurer au moins 44 px de haut ;
5. arrêt du serveur. Code de sortie 1 si un écran déborde, si une cible fait moins de 44 px
   ou si une page renvoie une erreur.
"""

from __future__ import annotations

import argparse
import os
import re
import signal
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Page, sync_playwright

RACINE = Path(__file__).resolve().parent.parent
PORT = 3100
URL = f"http://localhost:{PORT}"
LARGEURS = (360, 390, 1280)
THEMES = ("light", "dark")
ECRANS = {
    "stock": "/stock",
    "articles": "/articles",
    "lieux": "/lieux",
    "entrees": "/entrees",
    "sorties": "/sorties",
    "transferts": "/transferts",
    "historique": "/historique",
    "alertes": "/alertes",
    "plus": "/plus",
}

LIEUX_DEMO = ["Magasin", "Dépôt Nord", "Réserve jardin"]
# (référence, désignation, catégorie, unité, [(lieu, quantité, prix)])
ARTICLES_DEMO = [
    ("VIS-440", "Vis à bois 4×40 (boîte de 200)", "Quincaillerie", "lot", [("Magasin", "24", "38,50"), ("Dépôt Nord", "60", "36")]),
    ("CHV-12", "Chevilles nylon 8 mm", "Quincaillerie", "pièce", [("Magasin", "350", "0,45")]),
    ("PLQ-CP18", "Contreplaqué peuplier 18 mm", "Menuiserie", "pièce", [("Dépôt Nord", "15", "245")]),
    ("TUY-25", "Tuyau d'arrosage 25 m", "Jardinage", "pièce", [("Réserve jardin", "8", "189,90")]),
    ("TER-50", "Terreau universel 50 L", "Jardinage", "pièce", [("Réserve jardin", "30", "62")]),
    ("PER-18V", "Perceuse visseuse 18 V", "Outillage", "pièce", [("Magasin", "5", "899")]),
    ("CBL-PVC", "Câble gainé 3×1,5", "Quincaillerie", "mètre", [("Dépôt Nord", "120,5", "6,80")]),
]
# Sortie de démonstration, puis seuil égal au stock courant : l'alerte existe à chaque exécution.
ARTICLE_ALERTE, LIEU_ALERTE = "PER-18V", "Magasin"
SORTIE_DEMO = (ARTICLE_ALERTE, LIEU_ALERTE, "3", "Vente")
HAUTEUR_CIBLE_MIN = 44


def generer_auth(mot_de_passe: str) -> dict[str, str]:
    # Mot de passe transmis par l'environnement (jamais en argument : il serait visible dans `ps`).
    sortie = subprocess.run(
        ["node", "scripts/generer-auth.mjs"],
        cwd=RACINE, check=True, capture_output=True, text=True,
        env={**os.environ, "AUTH_MOT_DE_PASSE_A_HACHER": mot_de_passe},
    ).stdout
    variables = dict(re.findall(r"^(AUTH_[A-Z_0-9]+)=(.*)$", sortie, re.M))
    if set(variables) != {"AUTH_SECRET", "AUTH_MOT_DE_PASSE_HASH_B64"}:
        sys.exit("generer-auth.mjs n'a pas produit les variables attendues")
    return variables


def base_locale() -> bool:
    """Vrai si DATABASE_URL (.env ou environnement) vise localhost ; la valeur n'est jamais affichée."""
    url = os.environ.get("DATABASE_URL")
    fichier = RACINE / ".env"
    if not url and fichier.exists():
        trouve = re.search(r"^DATABASE_URL=(.*)$", fichier.read_text(), re.M)
        url = trouve.group(1).strip().strip("\"'") if trouve else None
    return bool(url) and urlparse(url).hostname in {"localhost", "127.0.0.1", "::1"}


def demarrer_serveur(env_auth: dict[str, str], identifiant: str) -> subprocess.Popen:
    subprocess.run(["fuser", "-k", f"{PORT}/tcp"], capture_output=True)
    env = {**os.environ, **env_auth, "AUTH_IDENTIFIANT": identifiant}
    serveur = subprocess.Popen(
        ["npx", "next", "start", "-p", str(PORT)],
        cwd=RACINE, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT,
        start_new_session=True,
    )
    for _ in range(60):
        try:
            urllib.request.urlopen(f"{URL}/connexion", timeout=2)
            return serveur
        except OSError:
            time.sleep(1)
    arreter(serveur)
    sys.exit("Le serveur n'a pas démarré sur le port 3100")


def arreter(serveur: subprocess.Popen) -> None:
    os.killpg(serveur.pid, signal.SIGTERM)
    serveur.wait(timeout=15)


def se_connecter(page: Page, identifiant: str, mot_de_passe: str) -> None:
    page.goto(f"{URL}/connexion")
    page.get_by_label("Identifiant").fill(identifiant)
    page.get_by_label("Mot de passe").fill(mot_de_passe)
    page.get_by_role("button", name="Se connecter").click()
    page.wait_for_url(re.compile(r"/stock"))


def envoyer(page: Page, bouton: str) -> None:
    page.get_by_role("button", name=bouton).click()
    page.wait_for_timeout(700)


def donnees_demo_presentes(page: Page) -> bool:
    page.goto(f"{URL}/articles?q={ARTICLE_ALERTE}")
    return page.get_by_text(ARTICLE_ALERTE, exact=True).count() > 0


def creer_donnees_demo(page: Page) -> None:
    """Idempotent : les mouvements ne sont créés qu'une fois ; le seuil d'alerte est recalé à chaque fois."""
    if donnees_demo_presentes(page):
        print("Données de démonstration déjà présentes : création ignorée.")
    else:
        creer_mouvements_demo(page)
    garantir_alerte(page)


def creer_mouvements_demo(page: Page) -> None:
    page.goto(f"{URL}/lieux")
    for nom in LIEUX_DEMO:
        page.get_by_label("Nom du lieu").fill(nom)
        envoyer(page, "Ajouter")

    page.goto(f"{URL}/articles")
    for reference, designation, categorie, unite, _ in ARTICLES_DEMO:
        page.get_by_label("Référence").fill(reference)
        page.get_by_label("Désignation").fill(designation)
        page.get_by_label("Catégorie").select_option(label=categorie)
        page.get_by_label("Unité").select_option(label=unite)
        envoyer(page, "Ajouter")

    def mouvement(chemin: str, reference: str, champs: dict[str, str], listes: dict[str, str], bouton: str):
        page.goto(f"{URL}{chemin}")
        option = page.locator("select[name=articleId] option", has_text=reference).first
        page.locator("select[name=articleId]").select_option(option.get_attribute("value"))
        for libelle, valeur in listes.items():
            page.get_by_label(libelle).select_option(label=valeur)
        for libelle, valeur in champs.items():
            page.get_by_label(libelle).fill(valeur)
        envoyer(page, bouton)

    for reference, _, _, _, entrees in ARTICLES_DEMO:
        for lieu, quantite, prix in entrees:
            mouvement("/entrees", reference, {"Quantité": quantite, "Prix d'achat unitaire (MAD)": prix},
                      {"Lieu de réception": lieu}, "Enregistrer l'entrée")
    mouvement("/transferts", "VIS-440", {"Quantité": "10"},
              {"Lieu de départ": "Dépôt Nord", "Lieu d'arrivée": "Magasin"}, "Enregistrer le transfert")

    reference, lieu, quantite, motif = SORTIE_DEMO
    mouvement("/sorties", reference, {"Quantité": quantite}, {"Lieu de sortie": lieu, "Motif": motif},
              "Enregistrer la sortie")


def garantir_alerte(page: Page) -> None:
    """Seuil de l'article de démonstration = son stock courant au lieu (alerte quand stock <= seuil)."""
    page.goto(f"{URL}/articles?q={ARTICLE_ALERTE}")
    page.get_by_role("link", name=re.compile("Perceuse")).first.click()
    ligne = page.locator("li", has=page.get_by_label(f"Seuil d'alerte au lieu {LIEU_ALERTE}"))
    stock = re.search(r"En stock : ([\d,]+)", ligne.inner_text()).group(1)
    page.get_by_label(f"Seuil d'alerte au lieu {LIEU_ALERTE}").fill(stock)
    envoyer(page, "Enregistrer les seuils")


def premier_article(page: Page) -> str | None:
    page.goto(f"{URL}/articles")
    lien = page.locator("a[href^='/articles/']").first
    return lien.get_attribute("href") if lien.count() else None


# Liens, boutons et champs visibles ; une case à cocher est mesurée par son libellé (zone cliquable).
SCRIPT_CIBLES = """(minimum) => {
  const cibles = document.querySelectorAll(
    "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]");
  const petites = [];
  for (const element of cibles) {
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || element.closest("[aria-hidden=true], [inert]")) continue;
    const zone = ["checkbox", "radio"].includes(element.type) ? element.closest("label") ?? element : element;
    const rect = zone.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (rect.height + 0.5 < minimum) {
      const texte = (element.getAttribute("aria-label") || element.textContent || element.name || "").trim();
      petites.push({ hauteur: Math.round(rect.height),
        description: `${element.tagName.toLowerCase()} « ${texte.slice(0, 40)} »` });
    }
  }
  return petites;
}"""


def petites_cibles(page: Page) -> list[dict]:
    return page.evaluate(SCRIPT_CIBLES, HAUTEUR_CIBLE_MIN)


def capturer(contexte, chemin: str, fichier: Path, largeur: int, erreurs: list[str]) -> None:
    page = contexte.new_page()
    reponse = page.goto(f"{URL}{chemin}", wait_until="networkidle")
    if reponse is None or reponse.status >= 400:
        erreurs.append(f"{chemin} : statut {reponse.status if reponse else '?'}")
    page.screenshot(path=fichier, full_page=True)
    if largeur == 360:
        for cible in petites_cibles(page):
            erreurs.append(f"{chemin} : cible de {cible['hauteur']} px < {HAUTEUR_CIBLE_MIN} px ({cible['description']})")
        scroll, client = page.evaluate(
            "[document.documentElement.scrollWidth, document.documentElement.clientWidth]"
        )
        etat = "ok" if scroll <= client else "DÉBORDE"
        print(f"  {chemin:<22} scrollWidth {scroll} / clientWidth {client} : {etat} ; cibles >= {HAUTEUR_CIBLE_MIN} px contrôlées")
        if scroll > client:
            erreurs.append(f"{chemin} déborde à 360 px ({scroll} > {client})")
    page.close()


def main() -> None:
    parametres = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parametres.add_argument("--build", action="store_true", help="lancer `npm run build` d'abord")
    parametres.add_argument("--donnees-demo", action="store_true", help="créer des données de démonstration (base locale)")
    parametres.add_argument("--sortie", default="/tmp/captures", help="dossier des captures")
    arguments = parametres.parse_args()

    mot_de_passe = os.environ.get("CONTROLE_UI_MOT_DE_PASSE", "")
    if len(mot_de_passe) < 12:
        sys.exit("Définir CONTROLE_UI_MOT_DE_PASSE (12 caractères minimum).")
    identifiant = os.environ.get("CONTROLE_UI_IDENTIFIANT", "controle-ui")
    if arguments.donnees_demo and not base_locale():
        sys.exit("--donnees-demo refusé : DATABASE_URL ne vise pas une base locale.")

    sortie = Path(arguments.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    if arguments.build:
        subprocess.run(["npm", "run", "build"], cwd=RACINE, check=True)

    serveur = demarrer_serveur(generer_auth(mot_de_passe), identifiant)
    erreurs: list[str] = []
    try:
        with sync_playwright() as p:
            navigateur = p.chromium.launch()
            # Écran de connexion (sans session), puis écrans connectés.
            for theme in THEMES:
                for largeur in LARGEURS:
                    contexte = navigateur.new_context(viewport={"width": largeur, "height": 800}, color_scheme=theme, locale="fr-FR")
                    capturer(contexte, "/connexion", sortie / f"connexion-{largeur}-{theme}.png", largeur, erreurs)
                    contexte.close()

            contexte = navigateur.new_context(viewport={"width": 1280, "height": 800}, locale="fr-FR")
            page = contexte.new_page()
            se_connecter(page, identifiant, mot_de_passe)
            if arguments.donnees_demo:
                creer_donnees_demo(page)
            ecrans = dict(ECRANS)
            fiche = premier_article(page)
            if fiche:
                ecrans["fiche-article"] = fiche
            etat_session = contexte.storage_state()
            contexte.close()

            for theme in THEMES:
                for largeur in LARGEURS:
                    print(f"{theme} {largeur} px")
                    contexte = navigateur.new_context(
                        viewport={"width": largeur, "height": 800}, color_scheme=theme, locale="fr-FR", storage_state=etat_session,
                    )
                    for nom, chemin in ecrans.items():
                        capturer(contexte, chemin, sortie / f"{nom}-{largeur}-{theme}.png", largeur, erreurs)
                    if largeur < 768:
                        page = contexte.new_page()
                        page.goto(f"{URL}/stock", wait_until="networkidle")
                        # Vue « écran » (non pleine page) : barre du bas à sa place réelle.
                        page.screenshot(path=sortie / f"stock-ecran-{largeur}-{theme}.png")
                        page.get_by_role("button", name="Plus").click()
                        page.wait_for_timeout(300)
                        page.screenshot(path=sortie / f"menu-plus-{largeur}-{theme}.png")
                        for cible in petites_cibles(page):
                            erreurs.append(f"menu « Plus » : cible de {cible['hauteur']} px ({cible['description']})")
                        page.close()
                    contexte.close()
            navigateur.close()
    finally:
        arreter(serveur)

    print(f"\nCaptures : {sortie}")
    if erreurs:
        print("Anomalies :\n- " + "\n- ".join(erreurs))
        sys.exit(1)
    print("Aucun débordement ni cible < 44 px à 360 px, aucune erreur HTTP.")


if __name__ == "__main__":
    main()
