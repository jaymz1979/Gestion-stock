import { z } from "zod";

/**
 * Identifiant reçu de l'extérieur, **canonicalisé en minuscules** à la frontière : PostgreSQL
 * considère « ABC… » et « abc… » comme le même UUID, le code doit donc les comparer à l'identique.
 */
export const identifiant = (message: string) =>
  z.uuid({ error: message }).transform((id) => id.toLowerCase());

/**
 * Un identifiant reçu de l'extérieur (formulaire, URL) n'est jamais transmis tel quel à la base :
 * un identifiant malformé est traité comme un objet introuvable.
 */
export const estIdentifiantValide = (id: unknown): id is string => z.uuid().safeParse(id).success;
