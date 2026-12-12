"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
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
      <input
        name="designation"
        required
        maxLength={200}
        defaultValue={props.designation}
        placeholder="Désignation"
        aria-label="Désignation"
        className="champ min-w-64 flex-1"
      />
      <select
        name="categorie"
        required
        defaultValue={props.categorie ?? ""}
        aria-label="Catégorie"
        className="champ"
      >
        <option value="" disabled>
          Catégorie
        </option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {LIBELLES_CATEGORIE[c]}
          </option>
        ))}
      </select>
      <select
        name="unite"
        required
        defaultValue={props.unite ?? ""}
        aria-label="Unité"
        className="champ"
      >
        <option value="" disabled>
          Unité
        </option>
        {UNITES.map((u) => (
          <option key={u} value={u}>
            {LIBELLES_UNITE[u]}
          </option>
        ))}
      </select>
    </>
  );
}

export function FormulaireNouvelArticle() {
  const [etat, action, enCours] = useActionState(creerArticleAction, ETAT_INITIAL);
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <input
          name="reference"
          required
          maxLength={30}
          placeholder="Référence"
          aria-label="Référence"
          className="champ w-36"
        />
        <ChampsArticle />
        <button className="bouton" disabled={enCours}>
          Ajouter
        </button>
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
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={props.id} />
      <input type="hidden" name="version" value={props.version} />
      <div className="flex flex-wrap gap-2">
        <ChampsArticle {...props} />
      </div>
      <div className="flex items-center gap-3">
        <button className="bouton" disabled={enCours}>
          Enregistrer
        </button>
        <Link href="/articles" className="text-sm hover:underline">
          Retour au catalogue
        </Link>
      </div>
      <MessageFormulaire etat={etat} />
    </form>
  );
}

export function BoutonArchiver({ id }: { id: string }) {
  const [etat, action, enCours] = useActionState(archiverArticleAction, ETAT_INITIAL);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <button className="bouton-secondaire" disabled={enCours}>
        Archiver
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
