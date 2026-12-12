import { Suspense } from "react";
import { FormulaireConnexion } from "./formulaire";

export default function PageConnexion() {
  return (
    <section className="mx-auto mt-12 max-w-sm space-y-6">
      <h1 className="text-xl font-semibold">Connexion</h1>
      <Suspense>
        <FormulaireConnexion />
      </Suspense>
    </section>
  );
}
