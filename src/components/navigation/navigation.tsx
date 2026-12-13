import Ellipsis from "lucide-react/icons/ellipsis";
import X from "lucide-react/icons/x";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { BadgeAlertes } from "@/components/badge-alertes";
import { cx } from "@/components/ui/classes";
import { BoutonPlusActif, LienActif } from "./lien-actif";
import { CLASSE_LIGNE, MenuSecondaire } from "./menu-secondaire";
import { LIENS_PRINCIPAUX, LIENS_SECONDAIRES, type LienNavigation } from "./liens";
import { Marque } from "./marque";

const ID_MENU_PLUS = "menu-plus";

/** Masqué quand le navigateur ne gère pas le popover natif (Safari iOS < 17…). */
const SANS_POPOVER_MASQUE = "not-supports-[selector(:popover-open)]:hidden";
/** Masqué quand le navigateur gère le popover natif. */
const AVEC_POPOVER_MASQUE = "supports-[selector(:popover-open)]:hidden";

const LIEN_PAGE_PLUS: LienNavigation = { href: "/plus", libelle: "Plus", icone: Ellipsis };
const HREFS_PLUS = [LIEN_PAGE_PLUS.href, ...LIENS_SECONDAIRES.map((l) => l.href)];

/**
 * Téléphone (< 768 px) : barre fixée en bas, 4 entrées principales + « Plus » (popover natif).
 * Ordinateur : menu latéral en noyer avec toutes les entrées.
 * Un seul <nav> : les entrées secondaires sont masquées sur téléphone et reprises dans « Plus ».
 */
export function Navigation() {
  return (
    <>
      <nav
        aria-label="Navigation principale"
        className={cx(
          "fixed inset-x-0 bottom-0 z-40 border-t border-trait bg-surface shadow-flottant",
          "pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]",
          "md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:border-t-0 md:bg-noyer md:p-4 md:shadow-none",
        )}
      >
        <div className="mb-6 hidden px-2 pt-2 md:block">
          <Marque inverse />
        </div>
        <ul className="grid grid-cols-5 gap-1 px-1 py-1 md:flex md:flex-col md:p-0">
          {LIENS_PRINCIPAUX.map((lien) => (
            <li key={lien.href}>
              <Entree
                lien={lien}
                complement={
                  lien.href === "/alertes" && (
                    <Suspense>
                      <BadgeAlertes className="absolute top-0.5 left-1/2 ml-2 md:static md:ml-auto" />
                    </Suspense>
                  )
                }
              />
            </li>
          ))}
          <li className="hidden md:mt-4 md:mb-1 md:block md:px-3 md:text-sm md:font-semibold md:text-sur-noyer-doux">
            Gestion
          </li>
          {LIENS_SECONDAIRES.map((lien) => (
            <li key={lien.href} className="hidden md:block">
              <Entree lien={lien} />
            </li>
          ))}
          <li className="md:hidden">
            {/* Navigateur avec popover natif : bouton qui ouvre le menu. */}
            <Suspense fallback={<BoutonPlus />}>
              <BoutonPlusActif
                cible={ID_MENU_PLUS}
                hrefs={HREFS_PLUS}
                className={cx(CLASSE_ENTREE, SANS_POPOVER_MASQUE)}
              >
                <ContenuPlus />
              </BoutonPlusActif>
            </Suspense>
            {/* Repli (ex. iOS < 17) : lien vers la page /plus, qui reprend le même menu. */}
            <Entree lien={LIEN_PAGE_PLUS} className={AVEC_POPOVER_MASQUE} />
          </li>
        </ul>
        <div className="mt-auto hidden border-t border-noyer-actif pt-3 md:block">
          <Suspense>
            <BoutonDeconnexion
              className={cx(
                CLASSE_LIGNE,
                "w-full text-sur-noyer-doux hover:bg-noyer-actif hover:text-sur-noyer focus-visible:outline-focus-inverse",
              )}
            />
          </Suspense>
        </div>
        {/* Dans le <nav> : le popover passe dans la couche supérieure, il reste dans le repère. */}
        <section
          id={ID_MENU_PLUS}
          popover="auto"
          aria-labelledby={`${ID_MENU_PLUS}-titre`}
          className={cx(
            "inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-2xl border-t border-trait bg-surface p-4 text-texte shadow-flottant",
            "pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop:bg-noyer/50 md:hidden",
            SANS_POPOVER_MASQUE,
          )}
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 id={`${ID_MENU_PLUS}-titre`} className="font-titre text-lg font-semibold">
              Plus
            </h2>
            <button
              type="button"
              popoverTarget={ID_MENU_PLUS}
              popoverTargetAction="hide"
              aria-label="Fermer le menu"
              className="grid size-11 place-items-center rounded-lg text-texte-doux hover:bg-surface-creuse"
            >
              <X aria-hidden className="size-6" />
            </button>
          </div>
          <MenuSecondaire />
        </section>
      </nav>
    </>
  );
}

/** Entrée de la barre du bas (téléphone) qui devient une ligne du menu latéral (ordinateur). */
const CLASSE_ENTREE = cx(
  "group relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-lg px-1",
  "text-[0.8125rem] font-semibold text-texte-doux hover:text-texte",
  "aria-[current=page]:text-primaire data-actif:text-primaire",
  "md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base",
  "md:text-sur-noyer-doux md:hover:bg-noyer-actif md:hover:text-sur-noyer md:focus-visible:outline-focus-inverse",
  "md:aria-[current=page]:bg-noyer-actif md:aria-[current=page]:text-sur-noyer",
);

const CLASSE_PASTILLE_ICONE = cx(
  "grid h-7 w-12 place-items-center rounded-full",
  "group-aria-[current=page]:bg-succes-fond group-data-actif:bg-succes-fond",
  "md:h-auto md:w-auto md:group-aria-[current=page]:bg-transparent",
);

function ContenuEntree({ lien }: { lien: LienNavigation }) {
  const Icone = lien.icone;
  return (
    <>
      <span className={CLASSE_PASTILLE_ICONE}>
        <Icone aria-hidden className="size-6 md:size-5" />
      </span>
      <span className="md:hidden">{lien.libelleCourt ?? lien.libelle}</span>
      <span className="hidden md:inline">{lien.libelle}</span>
    </>
  );
}

/**
 * Le chemin courant n'est pas connu au pré-rendu d'une route à paramètre (ex. /articles/[id]) :
 * le repli est le même lien sans état actif. `complement` (pastille dynamique) n'est rendu
 * que dans le lien final, pour ne pas lancer deux fois sa requête.
 */
function Entree({
  lien,
  complement,
  className,
}: {
  lien: LienNavigation;
  complement?: ReactNode;
  className?: string;
}) {
  return (
    <Suspense
      fallback={
        <Link href={lien.href} className={cx(CLASSE_ENTREE, className)}>
          <ContenuEntree lien={lien} />
        </Link>
      }
    >
      <LienActif href={lien.href} className={cx(CLASSE_ENTREE, className)}>
        <ContenuEntree lien={lien} />
        {complement}
      </LienActif>
    </Suspense>
  );
}

function ContenuPlus() {
  return (
    <>
      <span className={CLASSE_PASTILLE_ICONE}>
        <Ellipsis aria-hidden className="size-6" />
      </span>
      <span>Plus</span>
    </>
  );
}

function BoutonPlus() {
  return (
    <button
      type="button"
      popoverTarget={ID_MENU_PLUS}
      className={cx(CLASSE_ENTREE, SANS_POPOVER_MASQUE)}
    >
      <ContenuPlus />
    </button>
  );
}
