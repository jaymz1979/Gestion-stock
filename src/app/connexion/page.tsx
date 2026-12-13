import { Suspense } from "react";
import { Marque } from "@/components/navigation/marque";
import { Carte } from "@/components/ui/carte";
import { FormulaireConnexion } from "./formulaire";

export default function PageConnexion() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="flex justify-center">
        <Marque />
      </div>
      <Carte>
        <h1 className="mb-1 font-titre text-2xl font-bold">Connexion</h1>
        <p className="mb-5 text-texte-doux">Accès réservé au gérant.</p>
        <Suspense>
          <FormulaireConnexion />
        </Suspense>
      </Carte>
    </main>
  );
}
