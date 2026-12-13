import ArrowUpFromLine from "lucide-react/icons/arrow-up-from-line";
import { Suspense } from "react";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement } from "@/components/ui/texte";
import { SaisieMouvement } from "@/components/mouvements/saisie-mouvement";
import { FormulaireSortie } from "./formulaire";

/** US-04 */
export default function PageSorties() {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="Sortie de stock"
        icone={ArrowUpFromLine}
        description="Vente, casse ou usage interne."
      />
      <Suspense fallback={<Chargement />}>
        <SaisieMouvement
          verbe="enregistrer une sortie"
          formulaire={(donnees) => <FormulaireSortie {...donnees} />}
        />
      </Suspense>
    </div>
  );
}
