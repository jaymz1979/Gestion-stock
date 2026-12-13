import ArrowLeftRight from "lucide-react/icons/arrow-left-right";
import { Suspense } from "react";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement } from "@/components/ui/texte";
import { SaisieMouvement } from "@/components/mouvements/saisie-mouvement";
import { FormulaireTransfert } from "./formulaire";

/** US-05 */
export default function PageTransferts() {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="Transfert entre lieux"
        icone={ArrowLeftRight}
        description="Déplacer du stock d'un lieu à un autre."
      />
      <Suspense fallback={<Chargement />}>
        <SaisieMouvement
          verbe="enregistrer un transfert"
          lieuxMinimum={2}
          formulaire={(donnees) => <FormulaireTransfert {...donnees} />}
        />
      </Suspense>
    </div>
  );
}
