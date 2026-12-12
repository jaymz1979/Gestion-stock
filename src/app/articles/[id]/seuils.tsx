"use client";

import Decimal from "decimal.js";
import { MessageFormulaire } from "@/components/message-formulaire";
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
    return <p className="text-sm opacity-70">Aucun lieu actif.</p>;
  }
  return (
    <form ref={formulaire} onSubmit={envoyer} className="max-w-xl space-y-3">
      <input type="hidden" name="articleId" value={props.articleId} />
      <table className="w-full text-left text-sm">
        <thead className="border-b border-black/10 dark:border-white/15">
          <tr>
            <th className="py-2 pr-3">Lieu</th>
            <th className="py-2 pr-3 text-right">Stock</th>
            <th className="py-2">Seuil d&apos;alerte</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/10 dark:divide-white/15">
          {props.seuils.map((s) => (
            <tr key={s.lieuId}>
              <td className="py-2 pr-3">{s.lieu}</td>
              <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">
                {formaterQuantiteUnite(new Decimal(s.stock), props.unite)}
              </td>
              <td className="py-2">
                <input
                  name={`seuil:${s.lieuId}`}
                  defaultValue={s.seuil?.replace(".", ",") ?? ""}
                  inputMode="decimal"
                  placeholder="Aucun"
                  aria-label={`Seuil d'alerte au lieu ${s.lieu}`}
                  className="champ w-28"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs opacity-70">
        Alerte quand le stock du lieu est inférieur ou égal au seuil. Laisser vide : pas
        d&apos;alerte.
      </p>
      <button className="bouton" disabled={enCours}>
        Enregistrer les seuils
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
