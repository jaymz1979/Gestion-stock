import Decimal from "decimal.js";
import MapPin from "lucide-react/icons/map-pin";
import TriangleAlert from "lucide-react/icons/triangle-alert";
import Link from "next/link";
import { Suspense } from "react";
import { Encart } from "@/components/ui/encart";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement } from "@/components/ui/texte";
import { formaterQuantiteUnite } from "@/domain/valorisation";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerAlertes } from "@/server/services/alertes-service";

/** US-09 / RG-31 : liste « À réapprovisionner ». */
export default function PageAlertes() {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="À réapprovisionner"
        icone={TriangleAlert}
        description="Articles dont le stock d'un lieu est au niveau du seuil d'alerte ou en dessous."
      />
      <Suspense fallback={<Chargement />}>
        <ListeAlertes />
      </Suspense>
    </div>
  );
}

async function ListeAlertes() {
  await exigerSession();
  const alertes = await listerAlertes(getDb());
  if (alertes.length === 0) {
    return <Encart ton="succes">Aucun article sous son seuil d&apos;alerte.</Encart>;
  }
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {alertes.map((a) => {
        const q = (v: string) => formaterQuantiteUnite(new Decimal(v), a.unite);
        return (
          <li
            key={`${a.articleId}-${a.lieuId}`}
            className="rounded-xl border border-trait border-l-4 border-l-danger bg-surface p-4 shadow-carte"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-sm text-texte-doux">{a.reference}</p>
                <Link
                  href={`/articles/${a.articleId}`}
                  className="font-semibold break-words text-primaire underline-offset-4 hover:underline"
                >
                  {a.designation}
                </Link>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-creuse px-2.5 py-0.5 text-sm font-semibold">
                <MapPin aria-hidden className="size-4" />
                {a.lieu}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <dt className="text-sm text-texte-doux">Stock</dt>
                <dd className="font-semibold">{q(a.stock)}</dd>
              </div>
              <div>
                <dt className="text-sm text-texte-doux">Seuil</dt>
                <dd>{q(a.seuil)}</dd>
              </div>
              <div>
                <dt className="text-sm text-texte-doux">Manquant</dt>
                <dd className="font-bold text-danger">{q(a.manquant)}</dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
