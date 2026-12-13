import Decimal from "decimal.js";
import { Badge } from "@/components/ui/badge";
import { cx } from "@/components/ui/classes";
import { Tableau } from "@/components/ui/tableau";
import { TexteDoux } from "@/components/ui/texte";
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
  if (page.lignes.length === 0) return <TexteDoux>Aucun article.</TexteDoux>;
  return (
    <>
      <ul className="space-y-3 sm:hidden">
        {page.lignes.map((ligne) => (
          <CarteStock key={ligne.articleId} ligne={ligne} lieux={lieux} />
        ))}
      </ul>
      <div className="hidden sm:block">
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

/** Archivé : signalé par un badge (une opacité réduite dégraderait le contraste). */
const BadgeArchive = () => <Badge>Archivé</Badge>;

function CarteStock({ ligne, lieux }: { ligne: LigneStock; lieux: Lieu[] }) {
  const parLieu = repartition(ligne, lieux);
  return (
    <li
      className={cx(
        "rounded-xl border border-trait p-4 shadow-carte",
        ligne.archive ? "bg-surface-creuse" : "bg-surface",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-sm text-texte-doux">{ligne.reference}</p>
          <p className="font-semibold break-words">{ligne.designation}</p>
        </div>
        <p className="shrink-0 font-titre text-lg font-bold tabular-nums">{mad(ligne.valeur)}</p>
      </div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <Badge ton="miel">{LIBELLES_CATEGORIE[ligne.categorie]}</Badge>
        {ligne.archive && <BadgeArchive />}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
        <dt className="text-texte-doux">Total</dt>
        <dd className="text-right font-semibold">{total(ligne)}</dd>
        <dt className="text-texte-doux">Coût moyen</dt>
        <dd className="text-right">{mad(ligne.coutMoyen)}</dd>
      </dl>
      {parLieu.length === 0 ? (
        <TexteDoux className="mt-2 text-sm">Aucun stock</TexteDoux>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Quantité par lieu">
          {parLieu.map((p) => (
            <li key={p.lieu.id}>
              <Badge>
                {p.lieu.nom} <span className="tabular-nums">{p.quantite}</span>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function TableStock({ lignes, lieux }: { lignes: LigneStock[]; lieux: Lieu[] }) {
  return (
    <Tableau libelle="Inventaire">
      <thead>
        <tr>
          <th>Référence</th>
          <th>Désignation</th>
          <th>Catégorie</th>
          {lieux.map((l) => (
            <th key={l.id} className="num">
              {l.nom}
            </th>
          ))}
          <th className="num">Total</th>
          <th className="num">Coût moyen</th>
          <th className="num">Valeur</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr key={ligne.articleId} className={ligne.archive ? "bg-surface-creuse" : undefined}>
            <td className="font-mono text-sm whitespace-nowrap">{ligne.reference}</td>
            <td>
              {ligne.designation} {ligne.archive && <BadgeArchive />}
            </td>
            <td className="whitespace-nowrap">{LIBELLES_CATEGORIE[ligne.categorie]}</td>
            {lieux.map((l) => {
              const quantite = ligne.quantiteParLieu[l.id];
              return (
                <td key={l.id} className={cx("num", !quantite && "text-texte-doux")}>
                  {quantite ? formaterQuantite(new Decimal(quantite)) : "—"}
                </td>
              );
            })}
            <td className="num font-semibold">{total(ligne)}</td>
            <td className="num">{mad(ligne.coutMoyen)}</td>
            <td className="num font-semibold">{mad(ligne.valeur)}</td>
          </tr>
        ))}
      </tbody>
    </Tableau>
  );
}
