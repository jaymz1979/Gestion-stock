import { Pagination, urlAvecPage } from "@/components/pagination";
import type { FiltresStock, PageStock } from "@/domain/stock";

export function PaginationStock({ page, filtres }: { page: PageStock; filtres: FiltresStock }) {
  return (
    <Pagination
      page={page.page}
      nombrePages={page.nombrePages}
      total={page.total}
      libelleTotal="articles"
      lien={(numero) =>
        urlAvecPage(
          "/stock",
          {
            q: filtres.texte,
            lieu: filtres.lieuId,
            categorie: filtres.categorie,
            tri: filtres.tri === "reference" ? undefined : filtres.tri,
            archives: filtres.inclureArchives ? "1" : undefined,
          },
          numero,
        )
      }
    />
  );
}
