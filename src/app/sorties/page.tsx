import { Suspense } from "react";
import { SaisieMouvement } from "@/components/mouvements/saisie-mouvement";
import { FormulaireSortie } from "./formulaire";

/** US-04 */
export default function PageSorties() {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Sortie de stock</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <SaisieMouvement
          verbe="enregistrer une sortie"
          formulaire={(donnees) => <FormulaireSortie {...donnees} />}
        />
      </Suspense>
    </section>
  );
}
