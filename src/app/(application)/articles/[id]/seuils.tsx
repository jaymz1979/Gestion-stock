"use client";

import Decimal from "decimal.js";
import Save from "lucide-react/icons/save";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Bouton } from "@/components/ui/bouton";
import { ChampTexte } from "@/components/ui/champ";
import { TexteDoux } from "@/components/ui/texte";
import { useEnvoiFormulaire } from "@/components/use-envoi-formulaire";
import type { Unite } from "@/domain/article";
import type { SeuilLieu } from "@/domain/seuil";
import { formaterQuantiteUnite } from "@/domain/valorisation";
import { definirSeuilsAction } from "@/server/actions/seuils";

/** US-09 / RG-29 : un seuil facultatif par lieu actif (vide = pas d'alerte). */
export function FormulaireSeuils(props: { articleId: string; unite: Unite; seuils: SeuilLieu[] }) {
  // Saisie conservée après une erreur, et aussi après un succès (elle reflète alors les seuils enregistrés).
  const { etat, enCours, formulaire, envoyer } = useEnvoiFormulaire(definirSeuilsAction, {
    viderApresSucces: false,
  });
  if (props.seuils.length === 0) {
    return <TexteDoux>Aucun lieu actif.</TexteDoux>;
  }
  return (
    <form ref={formulaire} onSubmit={envoyer} className="space-y-4">
      <input type="hidden" name="articleId" value={props.articleId} />
      <ul className="divide-y divide-trait">
        {props.seuils.map((s) => {
          return (
            <li
              key={s.lieuId}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
            >
              <div className="min-w-0">
                <span className="block font-semibold">{s.lieu}</span>
                <span className="text-sm text-texte-doux tabular-nums">
                  En stock : {formaterQuantiteUnite(new Decimal(s.stock), props.unite)}
                </span>
              </div>
              <ChampTexte
                name={`seuil:${s.lieuId}`}
                defaultValue={s.seuil?.replace(".", ",") ?? ""}
                inputMode="decimal"
                placeholder="Aucun"
                aria-label={`Seuil d'alerte au lieu ${s.lieu}`}
                className="w-32 text-right tabular-nums"
              />
            </li>
          );
        })}
      </ul>
      <TexteDoux className="text-sm">
        Alerte quand le stock du lieu est inférieur ou égal au seuil. Laisser vide : pas
        d&apos;alerte.
      </TexteDoux>
      <Bouton icone={Save} disabled={enCours}>
        Enregistrer les seuils
      </Bouton>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
