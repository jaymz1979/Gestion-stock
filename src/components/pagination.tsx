import Link from "next/link";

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
    <nav className="flex items-center gap-4 text-sm" aria-label="Pagination">
      {props.page > 1 && <Link href={props.lien(props.page - 1)}>← Précédente</Link>}
      <span>
        Page {props.page} / {props.nombrePages} · {props.total} {props.libelleTotal}
      </span>
      {props.page < props.nombrePages && <Link href={props.lien(props.page + 1)}>Suivante →</Link>}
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
