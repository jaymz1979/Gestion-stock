import { randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination, urlAvecPage } from "@/components/pagination";
import type { ArticleSelectionnable } from "@/domain/article";
import {
  filtresHistoriqueSchema,
  FUSEAU_HORAIRE,
  LIBELLES_TYPE,
  TYPES_MOUVEMENT,
  type FiltresHistorique,
  type LigneHistorique,
} from "@/domain/historique";
import type { Lieu } from "@/domain/lieu";
import { LIBELLES_MOTIF } from "@/domain/mouvement";
import { formaterMontant, formaterQuantiteUnite } from "@/domain/valorisation";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerArticlesSelectionnables } from "@/server/services/article-service";
import { consulterHistorique } from "@/server/services/historique-service";
import { listerLieux } from "@/server/services/lieu-service";
import { BoutonAnnuler } from "./bouton-annuler";

/** US-08 */
export default function PageHistorique({ searchParams }: PageProps<"/historique">) {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Historique des mouvements</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/historique">, "searchParams">) {
  await exigerSession();
  const brut = await searchParams;
  const filtres = filtresHistoriqueSchema.parse({
    du: brut.du,
    au: brut.au,
    articleId: brut.article,
    lieuId: brut.lieu,
    type: brut.type,
    mouvementId: brut.mouvement,
    page: brut.page,
  });
  const db = getDb();
  const [page, articles, lieux] = await Promise.all([
    consulterHistorique(db, filtres),
    listerArticlesSelectionnables(db, { inclureArchives: true }),
    listerLieux(db, { inclureInactifs: true }),
  ]);

  return (
    <>
      {filtres.mouvementId && brut.annule === "1" && (
        <p
          role="status"
          className="rounded bg-green-700/10 p-3 text-sm text-green-800 dark:text-green-300"
        >
          Annulation enregistrée : le stock a été corrigé par le mouvement inverse ci-dessous.
        </p>
      )}
      {filtres.mouvementId ? (
        <p className="text-sm">
          Mouvement et son annulation ·{" "}
          <Link href="/historique" className="underline">
            Tout l&apos;historique
          </Link>
        </p>
      ) : (
        <Filtres filtres={filtres} articles={articles} lieux={lieux} />
      )}
      {page.lignes.length === 0 ? (
        <p className="text-sm opacity-70">Aucun mouvement.</p>
      ) : (
        <ul className="space-y-3">
          {page.lignes.map((ligne) => (
            <Mouvement key={ligne.id} ligne={ligne} />
          ))}
        </ul>
      )}
      <Pagination
        page={page.page}
        nombrePages={page.nombrePages}
        total={page.total}
        libelleTotal="mouvements"
        lien={(numero) =>
          urlAvecPage(
            "/historique",
            {
              du: filtres.du,
              au: filtres.au,
              article: filtres.articleId,
              lieu: filtres.lieuId,
              type: filtres.type,
              mouvement: filtres.mouvementId,
            },
            numero,
          )
        }
      />
    </>
  );
}

/** RG-28 : filtres dans l'URL (page partageable). */
function Filtres(props: {
  filtres: FiltresHistorique;
  articles: ArticleSelectionnable[];
  lieux: Lieu[];
}) {
  const { filtres } = props;
  return (
    <form className="flex flex-wrap items-end gap-2" role="search">
      <label className="space-y-1 text-sm">
        <span className="block">Du</span>
        <input type="date" name="du" defaultValue={filtres.du} className="champ" />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block">Au</span>
        <input type="date" name="au" defaultValue={filtres.au} className="champ" />
      </label>
      <select
        name="article"
        defaultValue={filtres.articleId ?? ""}
        aria-label="Article"
        className="champ max-w-56"
      >
        <option value="">Tous les articles</option>
        {props.articles.map((a) => (
          <option key={a.id} value={a.id}>
            {a.reference} — {a.designation}
          </option>
        ))}
      </select>
      <select name="lieu" defaultValue={filtres.lieuId ?? ""} aria-label="Lieu" className="champ">
        <option value="">Tous les lieux</option>
        {props.lieux.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nom}
          </option>
        ))}
      </select>
      <select name="type" defaultValue={filtres.type ?? ""} aria-label="Type" className="champ">
        <option value="">Tous les types</option>
        {TYPES_MOUVEMENT.map((t) => (
          <option key={t} value={t}>
            {LIBELLES_TYPE[t]}
          </option>
        ))}
      </select>
      <button className="bouton-secondaire">Filtrer</button>
    </form>
  );
}

const formatDate = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: FUSEAU_HORAIRE,
});

/** RG-27 */
function Mouvement({ ligne }: { ligne: LigneHistorique }) {
  const lieux =
    ligne.lieuSource && ligne.lieuDest
      ? `${ligne.lieuSource} → ${ligne.lieuDest}`
      : (ligne.lieuSource ?? ligne.lieuDest ?? "");
  const annule = ligne.statut === "ANNULE";
  return (
    <li
      id={`m-${ligne.id}`}
      className={`rounded border border-black/10 p-3 text-sm dark:border-white/15 ${annule ? "opacity-60" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span>
          <span className="font-semibold">{LIBELLES_TYPE[ligne.type]}</span>
          {ligne.motif && <span className="opacity-70"> · {LIBELLES_MOTIF[ligne.motif]}</span>}
          {annule && (
            <span className="ml-2 rounded bg-black/10 px-1.5 py-0.5 text-xs dark:bg-white/15">
              Annulé
            </span>
          )}
        </span>
        <time dateTime={ligne.creeLe} className="opacity-70 tabular-nums">
          {formatDate.format(new Date(ligne.creeLe))}
        </time>
      </div>
      <p>
        <span className="font-mono">{ligne.reference}</span> — {ligne.designation}
      </p>
      <div className="flex flex-wrap justify-between gap-2 tabular-nums">
        <span className="opacity-70">{lieux}</span>
        <span>
          {formaterQuantiteUnite(new Decimal(ligne.quantite), ligne.unite)} ·{" "}
          {formaterMontant(new Decimal(ligne.valeur))}
        </span>
      </div>
      {ligne.commentaire && <p className="mt-1 italic opacity-80">« {ligne.commentaire} »</p>}
      {/* Liens de traçabilité : vue dédiée, indépendante des filtres et de la pagination */}
      {ligne.annulePar && (
        <Link
          href={`/historique?mouvement=${ligne.id}`}
          className="mt-1 inline-block text-xs underline"
        >
          Voir l&apos;annulation
        </Link>
      )}
      {ligne.annuleMouvementId && (
        <Link
          href={`/historique?mouvement=${ligne.annuleMouvementId}`}
          className="mt-1 inline-block text-xs underline"
        >
          Voir le mouvement annulé
        </Link>
      )}
      {ligne.statut === "ACTIF" && ligne.type !== "ANNULATION" && (
        <div className="mt-2">
          <BoutonAnnuler mouvementId={ligne.id} idempotencyKey={randomUUID()} />
        </div>
      )}
    </li>
  );
}
