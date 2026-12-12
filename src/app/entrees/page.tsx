import { Suspense } from "react";
import { SaisieMouvement } from "@/components/mouvements/saisie-mouvement";
import { FormulaireEntree } from "./formulaire";

/** US-03 */
export default function PageEntrees() {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Entrée en stock</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <SaisieMouvement
          verbe="enregistrer une entrée"
          formulaire={(donnees) => <FormulaireEntree {...donnees} />}
        />
      </Suspense>
    </section>
  );
}
