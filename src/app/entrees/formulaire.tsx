"use client";

import {
  FormulaireMouvement,
  type DonneesSaisie,
} from "@/components/mouvements/formulaire-mouvement";
import { enregistrerEntreeAction } from "@/server/actions/mouvements";

export function FormulaireEntree(donnees: DonneesSaisie) {
  return (
    <FormulaireMouvement
      {...donnees}
      action={enregistrerEntreeAction}
      champsLieu={[{ name: "lieuId", libelle: "Lieu de réception" }]}
      libelleBouton="Enregistrer l'entrée"
    >
      <label className="block flex-1 space-y-1 text-sm">
        <span>Prix d&apos;achat unitaire (MAD)</span>
        <input
          name="prixUnitaire"
          required
          inputMode="decimal"
          placeholder="ex. 12,50"
          className="champ w-full"
        />
      </label>
    </FormulaireMouvement>
  );
}
