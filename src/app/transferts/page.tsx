import { Suspense } from "react";
import { SaisieMouvement } from "@/components/mouvements/saisie-mouvement";
import { FormulaireTransfert } from "./formulaire";

/** US-05 */
export default function PageTransferts() {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Transfert entre lieux</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <SaisieMouvement
          verbe="enregistrer un transfert"
          lieuxMinimum={2}
          formulaire={(donnees) => <FormulaireTransfert {...donnees} />}
        />
      </Suspense>
    </section>
  );
}
