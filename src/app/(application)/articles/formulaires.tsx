"use client";

import Archive from "lucide-react/icons/archive";
import ArrowLeft from "lucide-react/icons/arrow-left";
import Plus from "lucide-react/icons/plus";
import Save from "lucide-react/icons/save";
import { useActionState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Bouton, LienBouton } from "@/components/ui/bouton";
import { Champ, ChampListe, ChampTexte } from "@/components/ui/champ";
import {
  CATEGORIES,
  LIBELLES_CATEGORIE,
  LIBELLES_UNITE,
  UNITES,
  type Categorie,
  type Unite,
} from "@/domain/article";
import {
  archiverArticleAction,
  creerArticleAction,
  modifierArticleAction,
} from "@/server/actions/articles";
import { ETAT_INITIAL } from "@/server/actions/etat";

function ChampsArticle(props: { designation?: string; categorie?: Categorie; unite?: Unite }) {
  return (
    <>
      <Champ libelle="Désignation" className="col-span-2 lg:col-span-1">
        <ChampTexte
          name="designation"
          required
          maxLength={200}
          defaultValue={props.designation}
          placeholder="ex. Vis à bois 4×40"
        />
      </Champ>
      <Champ libelle="Catégorie">
        <ChampListe name="categorie" required defaultValue={props.categorie ?? ""}>
          <option value="" disabled>
            Choisir
          </option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {LIBELLES_CATEGORIE[c]}
            </option>
          ))}
        </ChampListe>
      </Champ>
      <Champ libelle="Unité">
        <ChampListe name="unite" required defaultValue={props.unite ?? ""}>
          <option value="" disabled>
            Choisir
          </option>
          {UNITES.map((u) => (
            <option key={u} value={u}>
              {LIBELLES_UNITE[u]}
            </option>
          ))}
        </ChampListe>
      </Champ>
    </>
  );
}

export function FormulaireNouvelArticle() {
  const [etat, action, enCours] = useActionState(creerArticleAction, ETAT_INITIAL);
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[9rem_minmax(0,1fr)_11rem_9rem_auto] lg:items-end">
        <Champ libelle="Référence" className="col-span-2 sm:col-span-1">
          <ChampTexte name="reference" required maxLength={30} placeholder="ex. VIS-440" />
        </Champ>
        <ChampsArticle />
        <Bouton icone={Plus} disabled={enCours} className="col-span-2 sm:col-span-1">
          Ajouter
        </Bouton>
      </div>
      <MessageFormulaire etat={etat} />
    </form>
  );
}

export function FormulaireModificationArticle(props: {
  id: string;
  designation: string;
  categorie: Categorie;
  unite: Unite;
  version: number;
}) {
  const [etat, action, enCours] = useActionState(modifierArticleAction, ETAT_INITIAL);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={props.id} />
      <input type="hidden" name="version" value={props.version} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1fr)_11rem_9rem]">
        <ChampsArticle {...props} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Bouton icone={Save} disabled={enCours}>
          Enregistrer
        </Bouton>
        <LienBouton href="/articles" variante="discret" icone={ArrowLeft}>
          Retour au catalogue
        </LienBouton>
      </div>
      <MessageFormulaire etat={etat} />
    </form>
  );
}

export function BoutonArchiver({ id, designation }: { id: string; designation: string }) {
  const [etat, action, enCours] = useActionState(archiverArticleAction, ETAT_INITIAL);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <Bouton
        variante="secondaire"
        taille="compacte"
        icone={Archive}
        disabled={enCours}
        aria-label={`Archiver ${designation}`}
      >
        Archiver
      </Bouton>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
