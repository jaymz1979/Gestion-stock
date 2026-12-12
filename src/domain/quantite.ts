import Decimal from "decimal.js";
import { echec, succes, type Resultat } from "./resultat";
import { uniteEstEntiere, type Unite } from "./article";

/** Plafond métier : bien en deçà de la capacité de NUMERIC(14,3). */
const QUANTITE_MAX = new Decimal("1000000000");
const PRIX_MAX = new Decimal("100000000");

const FORMAT_DECIMAL = /^\d+([.,]\d+)?$/;

/** Lit un nombre saisi (virgule ou point décimal) sans jamais passer par `number`. */
export function lireDecimal(saisie: unknown): Decimal | undefined {
  if (typeof saisie !== "string") return undefined;
  const texte = saisie.trim().replace(/\s/g, "");
  if (!FORMAT_DECIMAL.test(texte)) return undefined;
  return new Decimal(texte.replace(",", "."));
}

/** RG-08 / RG-09 : quantité strictement positive, entière ou à 3 décimales selon l'unité. */
export function validerQuantite(saisie: unknown, unite: Unite): Resultat<Decimal> {
  const quantite = lireDecimal(saisie);
  if (!quantite || quantite.lte(0)) {
    return echec("VALIDATION", "La quantité doit être un nombre strictement positif");
  }
  if (quantite.gt(QUANTITE_MAX)) return echec("VALIDATION", "La quantité est trop grande");
  if (uniteEstEntiere(unite)) {
    if (!quantite.isInteger()) return echec("VALIDATION", "Quantité entière attendue");
  } else if (quantite.decimalPlaces() > 3) {
    return echec("VALIDATION", "3 décimales au plus");
  }
  return succes(quantite);
}

/** RG-08 / H7 : prix d'achat unitaire positif ou nul, en dirhams, 2 décimales au plus. */
export function validerPrixUnitaire(saisie: unknown): Resultat<Decimal> {
  const prix = lireDecimal(saisie);
  if (!prix) return echec("VALIDATION", "Le prix d'achat doit être un nombre positif ou nul");
  if (prix.decimalPlaces() > 2) return echec("VALIDATION", "Le prix a 2 décimales au plus");
  if (prix.gt(PRIX_MAX)) return echec("VALIDATION", "Le prix est trop grand");
  return succes(prix);
}
