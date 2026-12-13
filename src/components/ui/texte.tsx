import type { ReactNode } from "react";
import { cx } from "./classes";

/** Texte secondaire (états vides, aides) au contraste vérifié. */
export function TexteDoux(props: { className?: string; children: ReactNode }) {
  return <p className={cx("text-texte-doux", props.className)}>{props.children}</p>;
}

/** Repli des <Suspense> : texte annoncé aux lecteurs d'écran. */
export function Chargement() {
  return (
    <p role="status" className="animate-pulse text-texte-doux">
      Chargement…
    </p>
  );
}
