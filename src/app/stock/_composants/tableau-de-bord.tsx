import Decimal from "decimal.js";
import Link from "next/link";
import { LIBELLES_CATEGORIE } from "@/domain/article";
import type { SyntheseStock } from "@/domain/stock";
import { ecartDeRepartition, formaterMontant, repartirAuCentime } from "@/domain/valorisation";
import { mad } from "./format";

/** RG-24 / RG-32 */
export function TableauDeBord({ synthese, alertes }: { synthese: SyntheseStock; alertes: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded border border-black/10 p-4 dark:border-white/15">
        <p className="text-sm opacity-70">Valeur totale du stock</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{mad(synthese.valeurTotale)}</p>
        <Link
          href="/alertes"
          className={`mt-3 inline-block text-sm hover:underline ${alertes > 0 ? "font-semibold text-red-600" : "opacity-70"}`}
        >
          {alertes === 0
            ? "Aucun article en alerte"
            : `${alertes} ${alertes > 1 ? "articles" : "article"} en alerte →`}
        </Link>
      </div>
      <Repartition
        titre="Par lieu"
        total={synthese.valeurTotale}
        lignes={synthese.parLieu.map((l) => ({ cle: l.lieuId, libelle: l.nom, valeur: l.valeur }))}
      />
      <Repartition
        titre="Par catégorie"
        total={synthese.valeurTotale}
        lignes={synthese.parCategorie.map((c) => ({
          cle: c.categorie,
          libelle: LIBELLES_CATEGORIE[c.categorie],
          valeur: c.valeur,
        }))}
      />
    </div>
  );
}

/** Les montants affichés sont répartis au centime : leur somme est exactement le total affiché. */
function Repartition(props: {
  titre: string;
  total: string;
  lignes: { cle: string; libelle: string; valeur: string }[];
}) {
  const parts = props.lignes.map((l) => new Decimal(l.valeur));
  const ecart = ecartDeRepartition(parts, new Decimal(props.total));
  if (ecart.abs().gt("0.005")) {
    // Signe d'une incohérence en base : la répartition ne doit jamais la masquer silencieusement.
    console.warn(
      JSON.stringify({
        evenement: "ecart_repartition",
        bloc: props.titre,
        ecart: ecart.toString(),
      }),
    );
  }
  const arrondis = repartirAuCentime(parts, new Decimal(props.total));
  return (
    <div className="rounded border border-black/10 p-4 dark:border-white/15">
      <p className="text-sm opacity-70">{props.titre}</p>
      {props.lignes.length === 0 ? (
        <p className="mt-1 text-sm opacity-60">—</p>
      ) : (
        <ul className="mt-1 space-y-0.5 text-sm">
          {props.lignes.map((l, i) => (
            <li key={l.cle} className="flex justify-between gap-3">
              <span>{l.libelle}</span>
              <span className="tabular-nums">{formaterMontant(arrondis[i])}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
