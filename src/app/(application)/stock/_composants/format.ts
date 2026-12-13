import Decimal from "decimal.js";
import { formaterMontant } from "@/domain/valorisation";

/** Montant en dirhams, arrondi pour l'affichage uniquement. */
export const mad = (valeur: string) => formaterMontant(new Decimal(valeur));
