"use client";

import ArrowDownToLine from "lucide-react/icons/arrow-down-to-line";
import {
  FormulaireMouvement,
  type DonneesSaisie,
} from "@/components/mouvements/formulaire-mouvement";
import { Champ, ChampTexte } from "@/components/ui/champ";
import { enregistrerEntreeAction } from "@/server/actions/mouvements";

export function FormulaireEntree(donnees: DonneesSaisie) {
  return (
    <FormulaireMouvement
      {...donnees}
      action={enregistrerEntreeAction}
      champsLieu={[{ name: "lieuId", libelle: "Lieu de réception" }]}
      libelleBouton="Enregistrer l'entrée"
      icone={ArrowDownToLine}
    >
      <Champ libelle="Prix d'achat unitaire (MAD)">
        <ChampTexte
          name="prixUnitaire"
          required
          inputMode="decimal"
          placeholder="ex. 12,50"
          className="tabular-nums"
        />
      </Champ>
    </FormulaireMouvement>
  );
}
