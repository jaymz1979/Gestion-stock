import Decimal from "decimal.js";
import Link from "next/link";
import { Suspense } from "react";
import { CATEGORIES, LIBELLES_CATEGORIE } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import {
  filtresStockSchema,
  LIBELLES_TRI,
  TRIS_STOCK,
  type FiltresStock,
  type PageStock,
  type SyntheseStock,
} from "@/domain/stock";
import {
  formaterMontant,
  formaterQuantite,
  formaterQuantiteUnite,
  repartirAuCentime,
} from "@/domain/valorisation";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerLieux } from "@/server/services/lieu-service";
import { consulterStock, syntheseStock } from "@/server/services/stock-service";

const mad = (valeur: string) => formaterMontant(new Decimal(valeur));

export default function PageStockVue({ searchParams }: PageProps<"/stock">) {
  return (
    <section className="space-y-8">
      <h1 className="text-xl font-semibold">Stock</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/stock">, "searchParams">) {
  await exigerSession();
  const brut = await searchParams;
  const filtres = filtresStockSchema.parse({
    texte: brut.q,
    lieuId: brut.lieu,
    categorie: brut.categorie,
    tri: brut.tri,
    page: brut.page,
    inclureArchives: brut.archives,
  });
  const db = getDb();
  const [synthese, lieux, page] = await Promise.all([
    syntheseStock(db),
    listerLieux(db),
    consulterStock(db, filtres),
  ]);

  return (
    <>
      <TableauDeBord synthese={synthese} />
      <Filtres filtres={filtres} lieux={lieux} />
      <TableStock page={page} lieux={lieux} />
      <Pagination page={page} filtres={filtres} />
    </>
  );
}

/** RG-24 */
function TableauDeBord({ synthese }: { synthese: SyntheseStock }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded border border-black/10 p-4 dark:border-white/15">
        <p className="text-sm opacity-70">Valeur totale du stock</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{mad(synthese.valeurTotale)}</p>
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
  const arrondis = repartirAuCentime(
    props.lignes.map((l) => new Decimal(l.valeur)),
    new Decimal(props.total),
  );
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

/** RG-25 / RG-26 : formulaire GET, l'état des filtres vit dans l'URL (partageable). */
function Filtres({ filtres, lieux }: { filtres: FiltresStock; lieux: Lieu[] }) {
  return (
    <form className="flex flex-wrap items-center gap-2" role="search">
      <input
        name="q"
        defaultValue={filtres.texte}
        placeholder="Référence ou désignation"
        aria-label="Rechercher"
        className="champ w-56"
      />
      <select name="lieu" defaultValue={filtres.lieuId ?? ""} aria-label="Lieu" className="champ">
        <option value="">Tous les lieux</option>
        {lieux.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nom}
          </option>
        ))}
      </select>
      <select
        name="categorie"
        defaultValue={filtres.categorie ?? ""}
        aria-label="Catégorie"
        className="champ"
      >
        <option value="">Toutes les catégories</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {LIBELLES_CATEGORIE[c]}
          </option>
        ))}
      </select>
      <select name="tri" defaultValue={filtres.tri} aria-label="Trier par" className="champ">
        {TRIS_STOCK.map((t) => (
          <option key={t} value={t}>
            Tri : {LIBELLES_TRI[t]}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-1 text-sm">
        <input type="checkbox" name="archives" value="1" defaultChecked={filtres.inclureArchives} />
        Archivés
      </label>
      <button className="bouton-secondaire">Filtrer</button>
    </form>
  );
}

/**
 * RG-23. Sur téléphone, seules les colonnes essentielles sont affichées (référence, total, valeur) ;
 * le coût moyen et le détail par lieu apparaissent dès la largeur tablette (et via le filtre Lieu).
 */
function TableStock({ page, lieux }: { page: PageStock; lieux: Lieu[] }) {
  if (page.lignes.length === 0) return <p className="text-sm opacity-70">Aucun article.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-black/10 dark:border-white/15">
          <tr>
            <th className="py-2 pr-3">Référence</th>
            <th className="hidden py-2 pr-3 md:table-cell">Désignation</th>
            <th className="hidden py-2 pr-3 lg:table-cell">Catégorie</th>
            {lieux.map((l) => (
              <th key={l.id} className="hidden py-2 pr-3 text-right sm:table-cell">
                {l.nom}
              </th>
            ))}
            <th className="py-2 pr-3 text-right">Total</th>
            <th className="hidden py-2 pr-3 text-right sm:table-cell">Coût moyen</th>
            <th className="py-2 text-right">Valeur</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/10 dark:divide-white/15">
          {page.lignes.map((ligne) => (
            <tr key={ligne.articleId} className={ligne.archive ? "opacity-50" : ""}>
              <td className="py-2 pr-3 font-mono whitespace-nowrap" title={ligne.designation}>
                {ligne.reference}
              </td>
              <td className="hidden py-2 pr-3 md:table-cell">{ligne.designation}</td>
              <td className="hidden py-2 pr-3 lg:table-cell">
                {LIBELLES_CATEGORIE[ligne.categorie]}
              </td>
              {lieux.map((l) => {
                const quantite = ligne.quantiteParLieu[l.id];
                return (
                  <td key={l.id} className="hidden py-2 pr-3 text-right tabular-nums sm:table-cell">
                    {quantite ? formaterQuantite(new Decimal(quantite)) : "—"}
                  </td>
                );
              })}
              <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">
                {formaterQuantiteUnite(new Decimal(ligne.quantiteTotale), ligne.unite)}
              </td>
              <td className="hidden py-2 pr-3 text-right whitespace-nowrap tabular-nums sm:table-cell">
                {mad(ligne.coutMoyen)}
              </td>
              <td className="py-2 text-right whitespace-nowrap tabular-nums">
                {mad(ligne.valeur)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pagination({ page, filtres }: { page: PageStock; filtres: FiltresStock }) {
  if (page.nombrePages <= 1) return null;
  const lien = (numero: number) => {
    const params = new URLSearchParams();
    if (filtres.texte) params.set("q", filtres.texte);
    if (filtres.lieuId) params.set("lieu", filtres.lieuId);
    if (filtres.categorie) params.set("categorie", filtres.categorie);
    if (filtres.tri !== "reference") params.set("tri", filtres.tri);
    if (filtres.inclureArchives) params.set("archives", "1");
    params.set("page", String(numero));
    return `/stock?${params}`;
  };
  return (
    <nav className="flex items-center gap-4 text-sm" aria-label="Pagination">
      {page.page > 1 && <Link href={lien(page.page - 1)}>← Précédente</Link>}
      <span>
        Page {page.page} / {page.nombrePages} · {page.total} articles
      </span>
      {page.page < page.nombrePages && <Link href={lien(page.page + 1)}>Suivante →</Link>}
    </nav>
  );
}
