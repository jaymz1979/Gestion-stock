import Link from "next/link";
import { Suspense } from "react";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { cx } from "@/components/ui/classes";
import { LienActif } from "./lien-actif";
import { LIENS_SECONDAIRES } from "./liens";

/** Ligne de menu (menu latéral, menu « Plus ») : cible ≥ 44 px. */
export const CLASSE_LIGNE =
  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-semibold";

const CLASSE_LIGNE_MENU = cx(
  CLASSE_LIGNE,
  "min-h-12 text-texte hover:bg-surface-creuse aria-[current=page]:bg-succes-fond aria-[current=page]:text-primaire",
);

/** Entrées secondaires et déconnexion : menu « Plus » (popover) et page /plus (repli). */
export function MenuSecondaire() {
  return (
    <>
      <ul className="space-y-1">
        {LIENS_SECONDAIRES.map((lien) => {
          const Icone = lien.icone;
          return (
            <li key={lien.href}>
              <Suspense
                fallback={
                  <Link href={lien.href} className={CLASSE_LIGNE_MENU}>
                    <Icone aria-hidden className="size-5" />
                    {lien.libelle}
                  </Link>
                }
              >
                <LienActif href={lien.href} className={CLASSE_LIGNE_MENU}>
                  <Icone aria-hidden className="size-5" />
                  {lien.libelle}
                </LienActif>
              </Suspense>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 border-t border-trait pt-2">
        <Suspense>
          <BoutonDeconnexion
            className={cx(CLASSE_LIGNE, "w-full text-texte hover:bg-surface-creuse")}
          />
        </Suspense>
      </div>
    </>
  );
}
