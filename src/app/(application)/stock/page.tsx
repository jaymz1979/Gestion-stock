import LayoutDashboard from "lucide-react/icons/layout-dashboard";
import { Suspense } from "react";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement } from "@/components/ui/texte";
import { filtresStockSchema } from "@/domain/stock";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerLieux } from "@/server/services/lieu-service";
import { listerAlertes } from "@/server/services/alertes-service";
import { consulterStock, syntheseStock } from "@/server/services/stock-service";
import { Filtres } from "./_composants/filtres";
import { PaginationStock } from "./_composants/pagination";
import { TableauDeBord } from "./_composants/tableau-de-bord";
import { VueStock } from "./_composants/vue-stock";

/** US-07 : orchestration seulement (filtres lus depuis l'URL, appels des services de lecture). */
export default function PageStockVue({ searchParams }: PageProps<"/stock">) {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="Tableau de bord"
        icone={LayoutDashboard}
        description="Valeur du stock, alertes et inventaire par lieu."
      />
      <Suspense fallback={<Chargement />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/stock">, "searchParams">) {
  await exigerSession();
  const brut = await searchParams;
  const filtres = filtresStockSchema.parse({
    texte: brut.q,
    lieuId: brut.lieu,
    categorie: brut.categorie,
    tri: brut.tri,
    page: brut.page,
    inclureArchives: brut.archives,
  });
  const db = getDb();
  // La liste des alertes (et non leur seul nombre) permet de mettre en avant les premières.
  const [synthese, lieux, page, alertes] = await Promise.all([
    syntheseStock(db),
    listerLieux(db),
    consulterStock(db, filtres),
    listerAlertes(db),
  ]);
  const filtresActifs = Boolean(
    filtres.texte || filtres.lieuId || filtres.categorie || filtres.inclureArchives,
  );

  return (
    <>
      <TableauDeBord
        synthese={synthese}
        alertes={alertes}
        articles={{ nombre: page.total, filtres: filtresActifs }}
      />
      <section aria-labelledby="titre-inventaire" className="space-y-4 pt-2">
        <h2 id="titre-inventaire" className="font-titre text-xl font-bold">
          Inventaire
        </h2>
        <Filtres filtres={filtres} lieux={lieux} />
        <VueStock page={page} lieux={lieux} />
        <PaginationStock page={page} filtres={filtres} />
      </section>
    </>
  );
}
