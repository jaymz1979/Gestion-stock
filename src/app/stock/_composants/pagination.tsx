import Link from "next/link";
import type { FiltresStock, PageStock } from "@/domain/stock";

export function Pagination({ page, filtres }: { page: PageStock; filtres: FiltresStock }) {
  if (page.nombrePages <= 1) return null;
  const lien = (numero: number) => {
    const params = new URLSearchParams();
    if (filtres.texte) params.set("q", filtres.texte);
    if (filtres.lieuId) params.set("lieu", filtres.lieuId);
    if (filtres.categorie) params.set("categorie", filtres.categorie);
    if (filtres.tri !== "reference") params.set("tri", filtres.tri);
    if (filtres.inclureArchives) params.set("archives", "1");
    params.set("page", String(numero));
    return `/stock?${params}`;
  };
  return (
    <nav className="flex items-center gap-4 text-sm" aria-label="Pagination">
      {page.page > 1 && <Link href={lien(page.page - 1)}>← Précédente</Link>}
      <span>
        Page {page.page} / {page.nombrePages} · {page.total} articles
      </span>
      {page.page < page.nombrePages && <Link href={lien(page.page + 1)}>Suivante →</Link>}
    </nav>
  );
}
