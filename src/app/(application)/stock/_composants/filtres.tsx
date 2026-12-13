import Search from "lucide-react/icons/search";
import SlidersHorizontal from "lucide-react/icons/sliders-horizontal";
import { Bouton } from "@/components/ui/bouton";
import { CaseACocher, ChampListe, ChampTexte } from "@/components/ui/champ";
import { CATEGORIES, LIBELLES_CATEGORIE } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import { LIBELLES_TRI, TRIS_STOCK, type FiltresStock } from "@/domain/stock";

/**
 * Téléphone : une liste par ligne. Au-delà, chaque liste part de sa largeur naturelle (celle de
 * sa plus longue option) sans jamais rétrécir en dessous : la barre passe à la ligne plutôt que
 * de tronquer un libellé ; `max-w-full` borne un nom de lieu très long à la largeur de la barre.
 */
const LARGEUR_LISTE = "w-full sm:w-auto sm:max-w-full sm:flex-[1_0_auto]";

/** RG-25 / RG-26 : formulaire GET, l'état des filtres vit dans l'URL (partageable). */
export function Filtres({ filtres, lieux }: { filtres: FiltresStock; lieux: Lieu[] }) {
  return (
    <form
      role="search"
      aria-label="Filtrer l'inventaire"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-trait bg-surface p-3 shadow-carte"
    >
      <ChampTexte
        icone={Search}
        type="search"
        name="q"
        defaultValue={filtres.texte}
        placeholder="Référence ou désignation"
        aria-label="Rechercher"
        className="w-full sm:w-auto sm:flex-[2_1_14rem]"
      />
      <ChampListe
        name="lieu"
        defaultValue={filtres.lieuId ?? ""}
        aria-label="Lieu"
        className={LARGEUR_LISTE}
      >
        <option value="">Tous les lieux</option>
        {lieux.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nom}
          </option>
        ))}
      </ChampListe>
      <ChampListe
        name="categorie"
        defaultValue={filtres.categorie ?? ""}
        aria-label="Catégorie"
        className={LARGEUR_LISTE}
      >
        <option value="">Toutes catégories</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {LIBELLES_CATEGORIE[c]}
          </option>
        ))}
      </ChampListe>
      <ChampListe
        name="tri"
        defaultValue={filtres.tri}
        aria-label="Trier par"
        className={LARGEUR_LISTE}
      >
        {TRIS_STOCK.map((t) => (
          <option key={t} value={t}>
            Tri : {LIBELLES_TRI[t]}
          </option>
        ))}
      </ChampListe>
      <CaseACocher
        name="archives"
        value="1"
        defaultChecked={filtres.inclureArchives}
        libelle="Archivés"
        className="px-1"
      />
      <Bouton variante="secondaire" icone={SlidersHorizontal} className="ml-auto">
        Filtrer
      </Bouton>
    </form>
  );
}
