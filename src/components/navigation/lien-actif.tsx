"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { estActif } from "./liens";

type Props = Omit<ComponentProps<typeof Link>, "href" | "className"> & {
  href: string;
  /** Classes communes ; l'état actif est exposé par `aria-current` (à styler avec `aria-[current=page]:`). */
  className: string;
};

/**
 * Lien de navigation qui signale la page courante (`aria-current="page"`).
 * Dans un popover (« Plus » sur téléphone), le referme au clic : la mise en page persiste
 * entre les navigations, le menu resterait sinon ouvert.
 */
export function LienActif({ href, className, onClick, ...props }: Props) {
  const chemin = usePathname();
  return (
    <Link
      {...props}
      href={href}
      className={className}
      aria-current={estActif(href, chemin) ? "page" : undefined}
      onClick={(evenement) => {
        onClick?.(evenement);
        evenement.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
      }}
    />
  );
}

/** Bouton « Plus » : actif quand la page courante fait partie du menu qu'il ouvre. */
export function BoutonPlusActif(props: {
  cible: string;
  hrefs: readonly string[];
  className: string;
  children: React.ReactNode;
}) {
  const chemin = usePathname();
  const actif = props.hrefs.some((href) => estActif(href, chemin));
  return (
    <button
      type="button"
      popoverTarget={props.cible}
      className={props.className}
      data-actif={actif || undefined}
    >
      {props.children}
    </button>
  );
}
