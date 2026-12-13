import { randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import ArrowDownToLine from "lucide-react/icons/arrow-down-to-line";
import ArrowLeftRight from "lucide-react/icons/arrow-left-right";
import ArrowUpFromLine from "lucide-react/icons/arrow-up-from-line";
import History from "lucide-react/icons/history";
import SlidersHorizontal from "lucide-react/icons/sliders-horizontal";
import Undo2 from "lucide-react/icons/undo-2";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination, urlAvecPage } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Champ, ChampListe, ChampTexte } from "@/components/ui/champ";
import { cx } from "@/components/ui/classes";
import { Encart } from "@/components/ui/encart";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement, TexteDoux } from "@/components/ui/texte";
import type { ArticleSelectionnable } from "@/domain/article";
import {
  filtresHistoriqueSchema,
  FUSEAU_HORAIRE,
  LIBELLES_TYPE,
  TYPES_MOUVEMENT,
  type FiltresHistorique,
  type LigneHistorique,
  type TypeMouvement,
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
    <div className="space-y-6">
      <EntetePage
        titre="Historique des mouvements"
        icone={History}
        description="Entrées, sorties, transferts et annulations."
      />
      <Suspense fallback={<Chargement />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </div>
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
        <Encart ton="succes" role="status">
          Annulation enregistrée : le stock a été corrigé par le mouvement inverse ci-dessous.
        </Encart>
      )}
      {filtres.mouvementId ? (
        <p className="flex flex-wrap items-center gap-x-2">
          <span className="text-texte-doux">Mouvement et son annulation ·</span>
          <Link
            href="/historique"
            className="inline-flex min-h-11 items-center font-semibold text-primaire underline"
          >
            Tout l&apos;historique
          </Link>
        </p>
      ) : (
        <Filtres filtres={filtres} articles={articles} lieux={lieux} />
      )}
      {page.lignes.length === 0 ? (
        <TexteDoux>Aucun mouvement.</TexteDoux>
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
    <form
      role="search"
      aria-label="Filtrer l'historique"
      className="grid grid-cols-2 gap-3 rounded-xl border border-trait bg-surface p-3 shadow-carte lg:grid-cols-[repeat(2,minmax(0,10rem))_repeat(3,minmax(0,1fr))_auto] lg:items-end"
    >
      <Champ libelle="Du">
        <ChampTexte type="date" name="du" defaultValue={filtres.du} />
      </Champ>
      <Champ libelle="Au">
        <ChampTexte type="date" name="au" defaultValue={filtres.au} />
      </Champ>
      <Champ libelle="Article" className="col-span-2 lg:col-span-1">
        <ChampListe name="article" defaultValue={filtres.articleId ?? ""}>
          <option value="">Tous les articles</option>
          {props.articles.map((a) => (
            <option key={a.id} value={a.id}>
              {a.reference} — {a.designation}
            </option>
          ))}
        </ChampListe>
      </Champ>
      <Champ libelle="Lieu">
        <ChampListe name="lieu" defaultValue={filtres.lieuId ?? ""}>
          <option value="">Tous</option>
          {props.lieux.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nom}
            </option>
          ))}
        </ChampListe>
      </Champ>
      <Champ libelle="Type">
        <ChampListe name="type" defaultValue={filtres.type ?? ""}>
          <option value="">Tous</option>
          {TYPES_MOUVEMENT.map((t) => (
            <option key={t} value={t}>
              {LIBELLES_TYPE[t]}
            </option>
          ))}
        </ChampListe>
      </Champ>
      <Bouton variante="secondaire" icone={SlidersHorizontal} className="col-span-2 lg:col-span-1">
        Filtrer
      </Bouton>
    </form>
  );
}

const formatDate = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: FUSEAU_HORAIRE,
});

/** Icône et teinte de chaque type de mouvement (repère visuel, le libellé reste affiché). */
const APPARENCE_TYPE: Record<TypeMouvement, { icone: LucideIcon; classes: string }> = {
  ENTREE: { icone: ArrowDownToLine, classes: "bg-succes-fond text-succes" },
  SORTIE: { icone: ArrowUpFromLine, classes: "bg-miel-fond text-miel-texte" },
  TRANSFERT: { icone: ArrowLeftRight, classes: "bg-surface-creuse text-texte" },
  ANNULATION: { icone: Undo2, classes: "bg-danger-fond text-danger" },
};

const CLASSE_LIEN_TRACE =
  "mt-1 inline-flex min-h-11 items-center font-semibold text-primaire underline underline-offset-4";

/** RG-27 */
function Mouvement({ ligne }: { ligne: LigneHistorique }) {
  const lieux =
    ligne.lieuSource && ligne.lieuDest
      ? `${ligne.lieuSource} → ${ligne.lieuDest}`
      : (ligne.lieuSource ?? ligne.lieuDest ?? "");
  const annule = ligne.statut === "ANNULE";
  const { icone: Icone, classes } = APPARENCE_TYPE[ligne.type];
  return (
    <li
      id={`m-${ligne.id}`}
      className={cx(
        "flex gap-3 rounded-xl border border-trait p-4 shadow-carte",
        annule ? "bg-surface-creuse" : "bg-surface",
      )}
    >
      <span className={cx("grid size-10 shrink-0 place-items-center rounded-lg", classes)}>
        <Icone aria-hidden className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{LIBELLES_TYPE[ligne.type]}</span>
            {ligne.motif && (
              <span className="text-texte-doux">· {LIBELLES_MOTIF[ligne.motif]}</span>
            )}
            {annule && <Badge ton="danger">Annulé</Badge>}
          </span>
          <time dateTime={ligne.creeLe} className="text-sm text-texte-doux tabular-nums">
            {formatDate.format(new Date(ligne.creeLe))}
          </time>
        </div>
        <p className="break-words">
          <span className="font-mono text-sm text-texte-doux">{ligne.reference}</span>{" "}
          {ligne.designation}
        </p>
        <div className="mt-1 flex flex-wrap justify-between gap-x-3 gap-y-1 tabular-nums">
          <span className="text-texte-doux">{lieux}</span>
          <span className="font-semibold">
            {formaterQuantiteUnite(new Decimal(ligne.quantite), ligne.unite)} ·{" "}
            {formaterMontant(new Decimal(ligne.valeur))}
          </span>
        </div>
        {ligne.commentaire && (
          <p className="mt-1 text-texte-doux italic">« {ligne.commentaire} »</p>
        )}
        {/* Liens de traçabilité : vue dédiée, indépendante des filtres et de la pagination */}
        {ligne.annulePar && (
          <Link href={`/historique?mouvement=${ligne.id}`} className={CLASSE_LIEN_TRACE}>
            Voir l&apos;annulation
          </Link>
        )}
        {ligne.annuleMouvementId && (
          <Link
            href={`/historique?mouvement=${ligne.annuleMouvementId}`}
            className={CLASSE_LIEN_TRACE}
          >
            Voir le mouvement annulé
          </Link>
        )}
        {ligne.statut === "ACTIF" && ligne.type !== "ANNULATION" && (
          <div className="mt-1">
            <BoutonAnnuler mouvementId={ligne.id} idempotencyKey={randomUUID()} />
          </div>
        )}
      </div>
    </li>
  );
}
