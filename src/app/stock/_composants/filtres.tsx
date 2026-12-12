import { CATEGORIES, LIBELLES_CATEGORIE } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import { LIBELLES_TRI, TRIS_STOCK, type FiltresStock } from "@/domain/stock";

/** RG-25 / RG-26 : formulaire GET, l'état des filtres vit dans l'URL (partageable). */
export function Filtres({ filtres, lieux }: { filtres: FiltresStock; lieux: Lieu[] }) {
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
