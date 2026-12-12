import Decimal from "decimal.js";
import Link from "next/link";
import { Suspense } from "react";
import { formaterQuantiteUnite } from "@/domain/valorisation";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerAlertes } from "@/server/services/alertes-service";

/** US-09 / RG-31 : liste « À réapprovisionner ». */
export default function PageAlertes() {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">À réapprovisionner</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <ListeAlertes />
      </Suspense>
    </section>
  );
}

async function ListeAlertes() {
  await exigerSession();
  const alertes = await listerAlertes(getDb());
  if (alertes.length === 0) {
    return <p className="text-sm opacity-70">Aucun article sous son seuil d&apos;alerte.</p>;
  }
  return (
    <ul className="space-y-3">
      {alertes.map((a) => {
        const q = (v: string) => formaterQuantiteUnite(new Decimal(v), a.unite);
        return (
          <li
            key={`${a.articleId}-${a.lieuId}`}
            className="rounded border border-black/10 p-3 text-sm dark:border-white/15"
          >
            <div className="flex items-baseline justify-between gap-3">
              <Link href={`/articles/${a.articleId}`} className="font-mono hover:underline">
                {a.reference}
              </Link>
              <span className="font-semibold">{a.lieu}</span>
            </div>
            <p>{a.designation}</p>
            <dl className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <dt className="opacity-70">Stock</dt>
                <dd>{q(a.stock)}</dd>
              </div>
              <div>
                <dt className="opacity-70">Seuil</dt>
                <dd>{q(a.seuil)}</dd>
              </div>
              <div>
                <dt className="opacity-70">Manquant</dt>
                <dd className="font-semibold">{q(a.manquant)}</dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
