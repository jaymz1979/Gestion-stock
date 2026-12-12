import { z } from "zod";

const identifiantSchema = z.uuid();

/**
 * Un identifiant reçu de l'extérieur (formulaire, URL) n'est jamais transmis tel quel à la base :
 * un identifiant malformé est traité comme un objet introuvable.
 */
export const estIdentifiantValide = (id: unknown): id is string =>
  identifiantSchema.safeParse(id).success;
