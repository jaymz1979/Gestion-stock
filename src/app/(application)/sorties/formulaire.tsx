"use client";

import ArrowUpFromLine from "lucide-react/icons/arrow-up-from-line";
import {
  FormulaireMouvement,
  type DonneesSaisie,
} from "@/components/mouvements/formulaire-mouvement";
import { Champ, ChampListe } from "@/components/ui/champ";
import { LIBELLES_MOTIF, MOTIFS_SORTIE } from "@/domain/mouvement";
import { enregistrerSortieAction } from "@/server/actions/mouvements";

export function FormulaireSortie(donnees: DonneesSaisie) {
  return (
    <FormulaireMouvement
      {...donnees}
      action={enregistrerSortieAction}
      champsLieu={[{ name: "lieuId", libelle: "Lieu de sortie" }]}
      libelleBouton="Enregistrer la sortie"
      icone={ArrowUpFromLine}
    >
      <Champ libelle="Motif">
        <ChampListe name="motif" required defaultValue="">
          <option value="" disabled>
            Choisir un motif
          </option>
          {MOTIFS_SORTIE.map((m) => (
            <option key={m} value={m}>
              {LIBELLES_MOTIF[m]}
            </option>
          ))}
        </ChampListe>
      </Champ>
    </FormulaireMouvement>
  );
}
