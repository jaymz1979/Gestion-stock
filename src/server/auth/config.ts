import { z } from "zod";

const configSchema = z.object({
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET doit contenir au moins 32 caractères"),
  AUTH_IDENTIFIANT: z.string().trim().min(1, "AUTH_IDENTIFIANT est obligatoire"),
  // Hash bcrypt encodé en base64 : les « $ » d'un hash bcrypt seraient interprétés
  // comme des variables par le chargeur de .env de Next.js.
  AUTH_MOT_DE_PASSE_HASH_B64: z.string().min(1, "AUTH_MOT_DE_PASSE_HASH_B64 est obligatoire"),
});

export type ConfigAuth = { secret: string; identifiant: string; hashMotDePasse: string };

/** Lit et valide la configuration ; échoue explicitement si elle est absente ou invalide. */
export function lireConfigAuth(env: Record<string, string | undefined> = process.env): ConfigAuth {
  const resultat = configSchema.safeParse(env);
  if (!resultat.success) {
    throw new Error(
      `Configuration d'authentification invalide : ${resultat.error.issues[0].message}`,
    );
  }
  const hashMotDePasse = Buffer.from(resultat.data.AUTH_MOT_DE_PASSE_HASH_B64, "base64").toString();
  if (!/^\$2[aby]\$\d{2}\$.{53}$/.test(hashMotDePasse)) {
    throw new Error("AUTH_MOT_DE_PASSE_HASH_B64 ne contient pas un hash bcrypt valide");
  }
  return {
    secret: resultat.data.AUTH_SECRET,
    identifiant: resultat.data.AUTH_IDENTIFIANT,
    hashMotDePasse,
  };
}

let configMemorisee: ConfigAuth | undefined;

/** Configuration du processus, validée une seule fois. */
export function configAuth(): ConfigAuth {
  configMemorisee ??= lireConfigAuth();
  return configMemorisee;
}
