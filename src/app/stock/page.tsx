import { Suspense } from "react";
import { filtresStockSchema } from "@/domain/stock";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerLieux } from "@/server/services/lieu-service";
import { compterAlertes } from "@/server/services/alertes-service";
import { consulterStock, syntheseStock } from "@/server/services/stock-service";
import { Filtres } from "./_composants/filtres";
import { PaginationStock } from "./_composants/pagination";
import { TableauDeBord } from "./_composants/tableau-de-bord";
import { VueStock } from "./_composants/vue-stock";

/** US-07 : orchestration seulement (filtres lus depuis l'URL, appels des services de lecture). */
export default function PageStockVue({ searchParams }: PageProps<"/stock">) {
  return (
    <section className="space-y-8">
      <h1 className="text-xl font-semibold">Stock</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </section>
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
  const [synthese, lieux, page, alertes] = await Promise.all([
    syntheseStock(db),
    listerLieux(db),
    consulterStock(db, filtres),
    compterAlertes(db),
  ]);

  return (
    <>
      <TableauDeBord synthese={synthese} alertes={alertes} />
      <Filtres filtres={filtres} lieux={lieux} />
      <VueStock page={page} lieux={lieux} />
      <PaginationStock page={page} filtres={filtres} />
    </>
  );
}
