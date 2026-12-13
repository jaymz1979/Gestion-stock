// Génère les variables d'authentification à copier dans .env ou dans Vercel.
// Usage : npm run auth:generer -- "mon mot de passe"
//    ou : AUTH_MOT_DE_PASSE_A_HACHER="…" npm run auth:generer   (n'apparaît pas dans `ps`)
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const motDePasse = process.argv[2] ?? process.env.AUTH_MOT_DE_PASSE_A_HACHER;
if (!motDePasse || motDePasse.length < 12) {
  console.error('Usage : npm run auth:generer -- "mot de passe d\'au moins 12 caractères"');
  process.exit(1);
}

const hash = await bcrypt.hash(motDePasse, 12);
console.log(`AUTH_SECRET=${randomBytes(32).toString("base64url")}`);
console.log(`AUTH_MOT_DE_PASSE_HASH_B64=${Buffer.from(hash).toString("base64")}`);
