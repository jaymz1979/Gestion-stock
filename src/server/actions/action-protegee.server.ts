import "server-only";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { creerFabriqueActions } from "./action-protegee";

/** Fabrique branchée sur les vraies dépendances (racine de composition). */
export const actionProtegee = creerFabriqueActions({
  exigerSession,
  db: getDb,
  revalider: (chemin) => revalidatePath(chemin),
  journaliser: (evenement) => console.error(JSON.stringify(evenement)),
  relancerErreurFramework: unstable_rethrow,
});
