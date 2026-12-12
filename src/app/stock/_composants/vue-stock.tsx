import Decimal from "decimal.js";
import { LIBELLES_CATEGORIE } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import type { LigneStock, PageStock } from "@/domain/stock";
import { formaterQuantite, formaterQuantiteUnite } from "@/domain/valorisation";
import { mad } from "./format";

/**
 * RG-23 : toutes les informations sont affichées sur tous les écrans.
 * Téléphone : une carte par article ; tablette et ordinateur : un tableau.
 */
export function VueStock({ page, lieux }: { page: PageStock; lieux: Lieu[] }) {
  if (page.lignes.length === 0) return <p className="text-sm opacity-70">Aucun article.</p>;
  return (
    <>
      <ul className="space-y-3 sm:hidden">
        {page.lignes.map((ligne) => (
          <CarteStock key={ligne.articleId} ligne={ligne} lieux={lieux} />
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <TableStock lignes={page.lignes} lieux={lieux} />
      </div>
    </>
  );
}

const total = (ligne: LigneStock) =>
  formaterQuantiteUnite(new Decimal(ligne.quantiteTotale), ligne.unite);

/** Quantités par lieu, dans l'ordre des lieux, sans les lieux vides. */
const repartition = (ligne: LigneStock, lieux: Lieu[]) =>
  lieux
    .filter((l) => ligne.quantiteParLieu[l.id])
    .map((l) => ({
      lieu: l,
      quantite: formaterQuantite(new Decimal(ligne.quantiteParLieu[l.id])),
    }));

function CarteStock({ ligne, lieux }: { ligne: LigneStock; lieux: Lieu[] }) {
  const parLieu = repartition(ligne, lieux);
  return (
    <li
      className={`rounded border border-black/10 p-3 text-sm dark:border-white/15 ${ligne.archive ? "opacity-50" : ""}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono">{ligne.reference}</span>
        <span className="font-semibold tabular-nums">{mad(ligne.valeur)}</span>
      </div>
      <p>{ligne.designation}</p>
      <p className="opacity-70">{LIBELLES_CATEGORIE[ligne.categorie]}</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 tabular-nums">
        <dt className="opacity-70">Total</dt>
        <dd className="text-right">{total(ligne)}</dd>
        <dt className="opacity-70">Coût moyen</dt>
        <dd className="text-right">{mad(ligne.coutMoyen)}</dd>
      </dl>
      <p className="mt-1 opacity-70">
        {parLieu.length === 0
          ? "Aucun stock"
          : parLieu.map((p) => `${p.lieu.nom} ${p.quantite}`).join(" · ")}
      </p>
    </li>
  );
}

function TableStock({ lignes, lieux }: { lignes: LigneStock[]; lieux: Lieu[] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-black/10 dark:border-white/15">
        <tr>
          <th className="py-2 pr-3">Référence</th>
          <th className="py-2 pr-3">Désignation</th>
          <th className="py-2 pr-3">Catégorie</th>
          {lieux.map((l) => (
            <th key={l.id} className="py-2 pr-3 text-right">
              {l.nom}
            </th>
          ))}
          <th className="py-2 pr-3 text-right">Total</th>
          <th className="py-2 pr-3 text-right">Coût moyen</th>
          <th className="py-2 text-right">Valeur</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-black/10 dark:divide-white/15">
        {lignes.map((ligne) => (
          <tr key={ligne.articleId} className={ligne.archive ? "opacity-50" : ""}>
            <td className="py-2 pr-3 font-mono whitespace-nowrap">{ligne.reference}</td>
            <td className="py-2 pr-3">{ligne.designation}</td>
            <td className="py-2 pr-3">{LIBELLES_CATEGORIE[ligne.categorie]}</td>
            {lieux.map((l) => {
              const quantite = ligne.quantiteParLieu[l.id];
              return (
                <td key={l.id} className="py-2 pr-3 text-right tabular-nums">
                  {quantite ? formaterQuantite(new Decimal(quantite)) : "—"}
                </td>
              );
            })}
            <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">{total(ligne)}</td>
            <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">
              {mad(ligne.coutMoyen)}
            </td>
            <td className="py-2 text-right whitespace-nowrap tabular-nums">{mad(ligne.valeur)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
