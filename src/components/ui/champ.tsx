import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./classes";

/**
 * Apparence commune des champs : hauteur tactile ≥ 44 px, bordure contrastée (≥ 3:1).
 * Ni largeur ni marge horizontale ici : l'appelant les fixe (pas de conflit de classes).
 * Dans un <Champ>, le contrôle prend toute la largeur (flex colonne).
 */
const CLASSES_CHAMP =
  "min-h-11 min-w-0 rounded-lg border border-bordure bg-surface py-2 text-base text-texte " +
  "placeholder:text-texte-doux";

/** Libellé visible au-dessus du contrôle, avec aide facultative. */
export function Champ(props: {
  libelle: string;
  aide?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx("flex min-w-0 flex-col gap-1.5", props.className)}>
      <span className="text-sm font-semibold text-texte">{props.libelle}</span>
      {props.children}
      {props.aide && <span className="text-sm text-texte-doux">{props.aide}</span>}
    </label>
  );
}

/** Champ de saisie ; `icone` : icône décorative à gauche (ex. recherche), le champ prend alors toute la largeur. */
export function ChampTexte({
  icone: Icone,
  className,
  ...props
}: { icone?: LucideIcon } & ComponentProps<"input">) {
  if (!Icone) return <input {...props} className={cx(CLASSES_CHAMP, "px-3", className)} />;
  return (
    <span className={cx("relative block min-w-0", className)}>
      <Icone
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texte-doux"
      />
      <input {...props} className={cx(CLASSES_CHAMP, "w-full pr-3 pl-10")} />
    </span>
  );
}

export function ChampListe({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select {...props} className={cx(CLASSES_CHAMP, "pr-8 pl-3", className)}>
      {children}
    </select>
  );
}

/** Case à cocher avec son libellé, zone cliquable ≥ 44 px. */
export function CaseACocher({
  libelle,
  className,
  ...props
}: { libelle: string } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className={cx("inline-flex min-h-11 items-center gap-2 text-base", className)}>
      <input {...props} type="checkbox" className="size-5 accent-primaire" />
      {libelle}
    </label>
  );
}
