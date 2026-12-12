import { Suspense } from "react";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerLieux } from "@/server/services/lieu-service";
import { ActionsLieu, FormulaireNouveauLieu } from "./formulaires";

export default function PageLieux() {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Lieux de stockage</h1>
      <FormulaireNouveauLieu />
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <ListeLieux />
      </Suspense>
    </section>
  );
}

async function ListeLieux() {
  await exigerSession();
  const lieux = await listerLieux(getDb(), { inclureInactifs: true });
  if (lieux.length === 0)
    return <p className="text-sm opacity-70">Aucun lieu pour l&apos;instant.</p>;
  return (
    <ul className="divide-y divide-black/10 dark:divide-white/15">
      {lieux.map((lieu) => (
        <li key={lieu.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <span className={lieu.actif ? "" : "opacity-50"}>
            {lieu.nom}
            {!lieu.actif && <span className="ml-2 text-xs">(désactivé)</span>}
          </span>
          {lieu.actif && <ActionsLieu id={lieu.id} nom={lieu.nom} />}
        </li>
      ))}
    </ul>
  );
}
