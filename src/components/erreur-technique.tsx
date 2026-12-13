"use client";

import RotateCcw from "lucide-react/icons/rotate-ccw";
import TriangleAlert from "lucide-react/icons/triangle-alert";
import { Bouton } from "@/components/ui/bouton";

/** Erreur technique inattendue : message neutre, sans détail interne, avec possibilité de réessayer. */
export function ErreurTechnique({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="mx-auto mt-10 max-w-md rounded-xl border border-trait bg-surface p-6 text-center shadow-carte">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger-fond text-danger">
        <TriangleAlert aria-hidden className="size-6" />
      </span>
      <h1 className="mt-3 font-titre text-xl font-bold">Une erreur technique est survenue</h1>
      <p className="mt-2 text-texte-doux">
        L&apos;opération n&apos;a pas pu aboutir. Réessayez dans un instant.
      </p>
      <Bouton className="mt-5" icone={RotateCcw} onClick={() => retry()}>
        Réessayer
      </Bouton>
    </section>
  );
}
