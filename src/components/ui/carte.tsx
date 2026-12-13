import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./classes";

/** Surface élevée (papier) ; `titre` facultatif, rendu en h2 avec son icône décorative. */
export function Carte(props: {
  titre?: string;
  icone?: LucideIcon;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const Icone = props.icone;
  return (
    <section
      className={cx(
        "min-w-0 rounded-xl border border-trait bg-surface p-4 shadow-carte sm:p-5",
        props.className,
      )}
    >
      {props.titre && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-titre text-lg font-semibold">
            {Icone && <Icone aria-hidden className="size-5 text-miel-texte" />}
            {props.titre}
          </h2>
          {props.action}
        </div>
      )}
      {props.children}
    </section>
  );
}
