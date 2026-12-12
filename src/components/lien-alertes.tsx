import Link from "next/link";
import { lireSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { compterAlertes } from "@/server/services/alertes-service";

/** RG-32 : lien du menu avec le nombre d'alertes en cours (connecté uniquement). */
export async function LienAlertes() {
  if (!(await lireSession())) return null;
  const nombre = await compterAlertes(getDb());
  return (
    <Link href="/alertes" className="text-sm hover:underline">
      Alertes
      {nombre > 0 && (
        <span
          className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-semibold text-white"
          aria-label={`${nombre} en cours`}
        >
          {nombre}
        </span>
      )}
    </Link>
  );
}
