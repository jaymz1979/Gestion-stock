import { z } from "zod";

export const NOM_LIEU_MAX = 50;

/** RG-01 : nom obligatoire, 50 caractères au plus. */
export const nomLieuSchema = z
  .string({ error: "Le nom est obligatoire" })
  .trim()
  .min(1, "Le nom est obligatoire")
  .max(NOM_LIEU_MAX, `Le nom ne doit pas dépasser ${NOM_LIEU_MAX} caractères`);

export const creerLieuSchema = z.object({ nom: nomLieuSchema });
export type CreerLieu = z.infer<typeof creerLieuSchema>;
