import Decimal from "decimal.js";
import { libelleUnite, type Unite } from "./article";

/**
 * Valorisation au coût moyen pondéré (ADR-0002) : on conserve la quantité et la valeur totales,
 * le CMP en est déduit. Aucun arrondi n'est stocké, il n'y a donc pas de dérive.
 */
export type Valorisation = { quantiteTotale: Decimal; valeurTotale: Decimal };

/** Entrée : valeur += q × prix d'achat ; quantité += q. */
export function appliquerEntree(
  actuelle: Valorisation,
  quantite: Decimal,
  prixUnitaire: Decimal,
): Valorisation {
  return {
    quantiteTotale: actuelle.quantiteTotale.plus(quantite),
    valeurTotale: actuelle.valeurTotale.plus(quantite.times(prixUnitaire)),
  };
}

/** Précision de stockage des valeurs (NUMERIC(16,4), ADR-0002). */
const DECIMALES_VALEUR = 4;

/**
 * RG-13 : une sortie est valorisée au CMP du moment et ne modifie pas le CMP.
 * La valeur sortie est arrondie à la précision de stockage, et la même valeur est retirée
 * du stock : le journal des mouvements et la valorisation restent égaux au centime de centime.
 * Si le stock tombe à zéro, la valeur restante est forcée à zéro (pas de résidu d'arrondi).
 *
 * Précondition : `quantite` ≤ quantité totale. Sa violation est une erreur de programmation
 * (l'appelant doit contrôler le stock du lieu, RG-12) : une exception est levée, jamais un stock négatif.
 */
export function appliquerSortie(
  actuelle: Valorisation,
  quantite: Decimal,
): { apres: Valorisation; valeurSortie: Decimal } {
  if (quantite.gt(actuelle.quantiteTotale)) {
    throw new RangeError(
      `Sortie impossible : ${quantite.toString()} demandés pour ${actuelle.quantiteTotale.toString()} en stock`,
    );
  }
  const quantiteTotale = actuelle.quantiteTotale.minus(quantite);
  if (quantiteTotale.isZero()) {
    return {
      apres: { quantiteTotale, valeurTotale: new Decimal(0) },
      valeurSortie: actuelle.valeurTotale,
    };
  }
  const valeurSortie = quantite
    .times(coutMoyen(actuelle))
    .toDecimalPlaces(DECIMALES_VALEUR, Decimal.ROUND_HALF_UP);
  return {
    apres: { quantiteTotale, valeurTotale: actuelle.valeurTotale.minus(valeurSortie) },
    valeurSortie,
  };
}

/**
 * US-06 / RG-21 (ADR-0002, amendement du 13/12/2026) : annule une entrée en retirant
 * `quantite × prix d'achat d'origine`. Calcul **exact**, car l'appelant n'autorise l'annulation
 * que si aucune sortie n'a eu lieu depuis l'entrée. La valeur tombe à zéro avec la quantité.
 *
 * Préconditions (violation = erreur de programmation, exception) : la quantité et la valeur
 * à retirer ne dépassent pas celles présentes.
 */
export function annulerEntree(
  actuelle: Valorisation,
  quantite: Decimal,
  prixOrigine: Decimal,
): { apres: Valorisation; valeurRetiree: Decimal } {
  const aRetirer = quantite.times(prixOrigine);
  if (quantite.gt(actuelle.quantiteTotale) || aRetirer.gt(actuelle.valeurTotale)) {
    throw new RangeError(
      `Annulation impossible : ${quantite.toString()} pour ${aRetirer.toString()} à retirer, ` +
        `${actuelle.quantiteTotale.toString()} pour ${actuelle.valeurTotale.toString()} présents`,
    );
  }
  const quantiteTotale = actuelle.quantiteTotale.minus(quantite);
  const valeurRetiree = quantiteTotale.isZero() ? actuelle.valeurTotale : aRetirer;
  return {
    apres: { quantiteTotale, valeurTotale: actuelle.valeurTotale.minus(valeurRetiree) },
    valeurRetiree,
  };
}

/** US-06 (ADR-0002) : annule une sortie en restituant la quantité et la valeur enregistrées sur la sortie. */
export function annulerSortie(
  actuelle: Valorisation,
  quantite: Decimal,
  valeurSortie: Decimal,
): Valorisation {
  return {
    quantiteTotale: actuelle.quantiteTotale.plus(quantite),
    valeurTotale: actuelle.valeurTotale.plus(valeurSortie),
  };
}

/** CMP exact (non arrondi) ; nul s'il n'y a pas de stock. */
export function coutMoyen(valorisation: Valorisation): Decimal {
  return valorisation.quantiteTotale.isZero()
    ? new Decimal(0)
    : valorisation.valeurTotale.dividedBy(valorisation.quantiteTotale);
}

/**
 * Espace insécable U+00A0, entre groupes de milliers et avant l'unité (« 25 826,20 MAD »).
 * Intl fr-FR emploie l'espace fine U+202F entre les milliers, mais nos polices (Source Sans 3,
 * Bitter) n'en ont pas le glyphe : le navigateur le prendrait dans une police de secours.
 * U+00A0 est présent dans les deux polices et, comme U+202F, interdit toute coupure de ligne.
 */
const ESPACE_INSECABLE = "\u00A0";

/**
 * Notation française d'un nombre écrit en notation décimale (« -1234.5 » → « -1 234,5 »).
 * Groupement sur la chaîne, sans passer par `number` (aucune perte de précision).
 */
function enNotationFrancaise(nombre: string): string {
  const [entier, decimales] = nombre.split(".");
  const groupe = entier.replace(/\B(?=(\d{3})+$)/g, ESPACE_INSECABLE);
  return decimales === undefined ? groupe : `${groupe},${decimales}`;
}

/** Affichage en dirhams : l'arrondi n'intervient qu'ici. */
export const formaterMontant = (montant: Decimal) =>
  `${enNotationFrancaise(montant.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2))}${ESPACE_INSECABLE}MAD`;

/** Quantité à 3 décimales au plus, zéros de fin retirés (« 1 250 », « 2,5 »). */
export const formaterQuantite = (quantite: Decimal) =>
  enNotationFrancaise(quantite.toDecimalPlaces(3).toFixed());

/** Quantité suivie de son unité accordée, ex. « 20 pièces », « 1,5 mètre », « 1 250 pièces ». */
export const formaterQuantiteUnite = (quantite: Decimal, unite: Unite) =>
  `${formaterQuantite(quantite)}${ESPACE_INSECABLE}${libelleUnite(unite, quantite.gte(2))}`;

/**
 * Arrondit au centime une répartition de `total` (plus forts restes) : les parts affichées
 * ont pour somme exacte le total affiché, sans écart d'un centime dû aux arrondis séparés.
 */
export function repartirAuCentime(parts: Decimal[], total: Decimal): Decimal[] {
  const centimes = (d: Decimal) => d.times(100);
  const planchers = parts.map((p) => centimes(p).floor());
  const cible = centimes(total).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  let reste = cible.minus(planchers.reduce((t, p) => t.plus(p), new Decimal(0))).toNumber();
  const ordre = parts
    .map((p, i) => ({ i, fraction: centimes(p).minus(planchers[i]) }))
    .sort((a, b) => b.fraction.comparedTo(a.fraction) || a.i - b.i);
  const resultat = [...planchers];
  for (const { i } of ordre) {
    if (reste <= 0) break;
    resultat[i] = resultat[i].plus(1);
    reste--;
  }
  return resultat.map((c) => c.dividedBy(100));
}

/** Écart entre la somme des parts et le total (nul si les données sont cohérentes). */
export const ecartDeRepartition = (parts: Decimal[], total: Decimal): Decimal =>
  parts.reduce((t, p) => t.plus(p), new Decimal(0)).minus(total);

/** Message d'insuffisance accordé : « 1 disponible », « 2,5 disponibles » (pluriel à partir de 2). */
export const stockInsuffisant = (disponible: Decimal, precision = "") =>
  `Stock insuffisant${precision} : ${formaterQuantite(disponible)} ${disponible.gte(2) ? "disponibles" : "disponible"}`;
