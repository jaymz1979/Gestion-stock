"use client";

import ArrowLeftRight from "lucide-react/icons/arrow-left-right";
import {
  FormulaireMouvement,
  type DonneesSaisie,
} from "@/components/mouvements/formulaire-mouvement";
import { enregistrerTransfertAction } from "@/server/actions/mouvements";

const LIEUX = [
  { name: "lieuSourceId", libelle: "Lieu de départ" },
  { name: "lieuDestId", libelle: "Lieu d'arrivée" },
];

export function FormulaireTransfert(donnees: DonneesSaisie) {
  return (
    <FormulaireMouvement
      {...donnees}
      action={enregistrerTransfertAction}
      champsLieu={LIEUX}
      libelleBouton="Enregistrer le transfert"
      icone={ArrowLeftRight}
    />
  );
}
