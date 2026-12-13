import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cx } from "./classes";

export type VarianteBouton = "primaire" | "secondaire" | "discret" | "danger";
export type TailleBouton = "normale" | "compacte";

type Apparence = {
  variante?: VarianteBouton;
  taille?: TailleBouton;
  /** Icône décorative placée avant le libellé (masquée aux lecteurs d'écran). */
  icone?: LucideIcon;
  pleineLargeur?: boolean;
};

const VARIANTES: Record<VarianteBouton, string> = {
  primaire: "bg-primaire text-sur-primaire shadow-carte hover:bg-primaire-survol",
  secondaire: "border border-bordure bg-surface text-texte hover:bg-surface-creuse",
  discret: "text-primaire underline-offset-4 hover:bg-surface-creuse hover:underline",
  danger: "bg-danger text-surface shadow-carte hover:opacity-90",
};

// Cible tactile ≥ 44 px dans les deux tailles (règle du projet).
const TAILLES: Record<TailleBouton, string> = {
  normale: "min-h-11 px-4 text-base",
  compacte: "min-h-11 px-3 text-sm",
};

/** Classes d'un bouton ou d'un lien présenté comme un bouton. */
export const classesBouton = ({
  variante = "primaire",
  taille = "normale",
  pleineLargeur,
}: Apparence) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap",
    "transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    VARIANTES[variante],
    TAILLES[taille],
    pleineLargeur && "w-full",
  );

function Contenu({ icone: Icone, children }: { icone?: LucideIcon; children: React.ReactNode }) {
  return (
    <>
      {Icone && <Icone aria-hidden className="size-5 shrink-0" />}
      {children}
    </>
  );
}

export function Bouton({
  variante,
  taille,
  icone,
  pleineLargeur,
  className,
  children,
  ...props
}: Apparence & ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cx(classesBouton({ variante, taille, pleineLargeur }), className)}
    >
      <Contenu icone={icone}>{children}</Contenu>
    </button>
  );
}

export function LienBouton({
  variante,
  taille,
  icone,
  pleineLargeur,
  className,
  children,
  ...props
}: Apparence & ComponentProps<typeof Link>) {
  return (
    <Link {...props} className={cx(classesBouton({ variante, taille, pleineLargeur }), className)}>
      <Contenu icone={icone}>{children}</Contenu>
    </Link>
  );
}
