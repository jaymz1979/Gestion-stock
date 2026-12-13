import ChevronLeft from "lucide-react/icons/chevron-left";
import ChevronRight from "lucide-react/icons/chevron-right";
import { LienBouton } from "@/components/ui/bouton";

/** Pagination générique : l'appelant fournit la construction des liens (filtres conservés). */
export function Pagination(props: {
  page: number;
  nombrePages: number;
  total: number;
  libelleTotal: string;
  lien: (numero: number) => string;
}) {
  if (props.nombrePages <= 1) return null;
  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-trait bg-surface p-2 shadow-carte"
      aria-label="Pagination"
    >
      {props.page > 1 ? (
        <LienBouton
          href={props.lien(props.page - 1)}
          variante="secondaire"
          taille="compacte"
          icone={ChevronLeft}
          aria-label="Page précédente"
        >
          <span className="hidden sm:inline">Précédente</span>
        </LienBouton>
      ) : (
        <span />
      )}
      <span className="text-center text-texte-doux tabular-nums">
        Page {props.page} / {props.nombrePages} · {props.total} {props.libelleTotal}
      </span>
      {props.page < props.nombrePages ? (
        <LienBouton
          href={props.lien(props.page + 1)}
          variante="secondaire"
          taille="compacte"
          aria-label="Page suivante"
        >
          <span className="hidden sm:inline">Suivante</span>
          <ChevronRight aria-hidden className="size-5" />
        </LienBouton>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** URL d'une liste avec ses paramètres non vides et le numéro de page. */
export function urlAvecPage(
  chemin: string,
  parametres: Record<string, string | undefined>,
  page: number,
): string {
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) if (valeur) params.set(cle, valeur);
  params.set("page", String(page));
  return `${chemin}?${params}`;
}
