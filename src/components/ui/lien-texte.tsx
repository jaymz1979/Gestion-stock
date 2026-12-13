import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "./classes";

export type TonLien = "primaire" | "danger" | "neutre";

const TONS: Record<TonLien, string> = {
  primaire: "text-primaire",
  danger: "text-danger",
  neutre: "text-texte",
};

/**
 * Lien textuel (vers une fiche, une vue détaillée…) : cible tactile ≥ 44 px garantie par
 * construction (règle du projet), quel que soit l'écran qui l'utilise.
 */
export function LienTexte({
  ton = "primaire",
  className,
  ...props
}: { ton?: TonLien } & ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={cx(
        "inline-flex min-h-11 items-center gap-1 font-semibold underline-offset-4 hover:underline",
        TONS[ton],
        className,
      )}
    />
  );
}
