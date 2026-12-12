import Decimal from "decimal.js";
import { uniteEstEntiere, type Unite } from "./article";
import { lireDecimal } from "./quantite";
import { echec, succes, type Resultat } from "./resultat";

const SEUIL_MAX = new Decimal("1000000000");

/**
 * RG-29 : seuil facultatif (saisie vide → aucun seuil), positif ou nul,
 * entier pour les unités pièce et lot, 3 décimales au plus sinon.
 */
export function validerSeuil(saisie: unknown, unite: Unite): Resultat<Decimal | null> {
  if (saisie === undefined || (typeof saisie === "string" && saisie.trim() === "")) {
    return succes(null);
  }
  const seuil = lireDecimal(saisie);
  if (!seuil || seuil.gt(SEUIL_MAX)) {
    return echec("VALIDATION", "Le seuil doit être un nombre positif ou nul");
  }
  if (uniteEstEntiere(unite) && !seuil.isInteger()) {
    return echec("VALIDATION", "Seuil entier attendu");
  }
  if (seuil.decimalPlaces() > 3) return echec("VALIDATION", "Le seuil a 3 décimales au plus");
  return succes(seuil);
}

/** RG-30 / RG-33 : en alerte quand le stock est inférieur ou égal au seuil ; jamais sans seuil. */
export const estEnAlerte = (stock: Decimal, seuil: Decimal | null): boolean =>
  seuil !== null && stock.lte(seuil);

/** RG-31 : quantité manquante = seuil − stock (nulle quand le stock est au seuil). */
export const quantiteManquante = (stock: Decimal, seuil: Decimal): Decimal => seuil.minus(stock);

/** Une ligne de la liste « À réapprovisionner » (RG-31). Décimaux sérialisés en texte. */
export type Alerte = {
  articleId: string;
  reference: string;
  designation: string;
  unite: Unite;
  lieuId: string;
  lieu: string;
  stock: string;
  seuil: string;
  manquant: string;
};

/** Seuil et stock d'un article dans un lieu actif (fiche article). */
export type SeuilLieu = { lieuId: string; lieu: string; stock: string; seuil: string | null };
