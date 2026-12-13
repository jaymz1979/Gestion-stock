import ArrowDownToLine from "lucide-react/icons/arrow-down-to-line";
import { Suspense } from "react";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement } from "@/components/ui/texte";
import { SaisieMouvement } from "@/components/mouvements/saisie-mouvement";
import { FormulaireEntree } from "./formulaire";

/** US-03 */
export default function PageEntrees() {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="Entrée en stock"
        icone={ArrowDownToLine}
        description="Réception de marchandise : le coût moyen est recalculé."
      />
      <Suspense fallback={<Chargement />}>
        <SaisieMouvement
          verbe="enregistrer une entrée"
          formulaire={(donnees) => <FormulaireEntree {...donnees} />}
        />
      </Suspense>
    </div>
  );
}
