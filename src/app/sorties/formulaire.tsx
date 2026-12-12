"use client";

import {
  FormulaireMouvement,
  type DonneesSaisie,
} from "@/components/mouvements/formulaire-mouvement";
import { LIBELLES_MOTIF, MOTIFS_SORTIE } from "@/domain/mouvement";
import { enregistrerSortieAction } from "@/server/actions/mouvements";

export function FormulaireSortie(donnees: DonneesSaisie) {
  return (
    <FormulaireMouvement
      {...donnees}
      action={enregistrerSortieAction}
      champsLieu={[{ name: "lieuId", libelle: "Lieu de sortie" }]}
      libelleBouton="Enregistrer la sortie"
    >
      <label className="block flex-1 space-y-1 text-sm">
        <span>Motif</span>
        <select name="motif" required defaultValue="" className="champ w-full">
          <option value="" disabled>
            Choisir un motif
          </option>
          {MOTIFS_SORTIE.map((m) => (
            <option key={m} value={m}>
              {LIBELLES_MOTIF[m]}
            </option>
          ))}
        </select>
      </label>
    </FormulaireMouvement>
  );
}
