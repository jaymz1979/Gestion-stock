import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Titre de page (h1) avec icône, sous-titre et actions facultatifs. */
export function EntetePage(props: {
  titre: ReactNode;
  icone?: LucideIcon;
  description?: string;
  actions?: ReactNode;
}) {
  const Icone = props.icone;
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 font-titre text-2xl font-bold text-texte sm:text-3xl">
          {Icone && (
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-miel-fond text-miel-texte">
              <Icone aria-hidden className="size-5" />
            </span>
          )}
          <span className="min-w-0 break-words">{props.titre}</span>
        </h1>
        {props.description && <p className="mt-1 text-texte-doux">{props.description}</p>}
      </div>
      {props.actions}
    </header>
  );
}
