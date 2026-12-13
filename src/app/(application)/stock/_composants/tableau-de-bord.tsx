import Decimal from "decimal.js";
import ArrowRight from "lucide-react/icons/arrow-right";
import Boxes from "lucide-react/icons/boxes";
import CircleCheck from "lucide-react/icons/circle-check";
import Coins from "lucide-react/icons/coins";
import MapPin from "lucide-react/icons/map-pin";
import Shapes from "lucide-react/icons/shapes";
import TriangleAlert from "lucide-react/icons/triangle-alert";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LIBELLES_CATEGORIE } from "@/domain/article";
import type { Alerte } from "@/domain/seuil";
import type { SyntheseStock } from "@/domain/stock";
import {
  ecartDeRepartition,
  formaterMontant,
  formaterQuantiteUnite,
  repartirAuCentime,
} from "@/domain/valorisation";
import { Carte } from "@/components/ui/carte";
import { cx } from "@/components/ui/classes";
import { TexteDoux } from "@/components/ui/texte";
import { mad } from "./format";

/** Nombre d'alertes détaillées sur le tableau de bord ; la liste complète est sur /alertes. */
const ALERTES_EN_APERCU = 3;

/** RG-24 / RG-32 : indicateurs, alertes mises en avant, répartition de la valeur. */
export function TableauDeBord(props: {
  synthese: SyntheseStock;
  alertes: Alerte[];
  /** Nombre d'articles de la vue Stock (dépend des filtres). */
  articles: { nombre: number; filtres: boolean };
}) {
  const { synthese, alertes } = props;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-5">
        <Indicateur
          libelle="Valeur du stock"
          icone={Coins}
          valeur={mad(synthese.valeurTotale)}
          className="col-span-3 lg:col-span-2"
          misEnAvant
        />
        <Indicateur
          libelle={props.articles.filtres ? "Articles trouvés" : "Articles actifs"}
          icone={Boxes}
          valeur={props.articles.nombre}
        />
        <Indicateur libelle="Lieux actifs" icone={MapPin} valeur={synthese.parLieu.length} />
        <Indicateur
          libelle="Alertes"
          icone={alertes.length > 0 ? TriangleAlert : CircleCheck}
          valeur={alertes.length}
          ton={alertes.length > 0 ? "danger" : "succes"}
          href="/alertes"
        />
      </div>

      {alertes.length > 0 && <ApercuAlertes alertes={alertes} />}

      <div className="grid gap-4 md:grid-cols-2">
        <Repartition
          titre="Valeur par lieu"
          icone={MapPin}
          couleur="bg-miel"
          total={synthese.valeurTotale}
          lignes={synthese.parLieu.map((l) => ({
            cle: l.lieuId,
            libelle: l.nom,
            valeur: l.valeur,
          }))}
        />
        <Repartition
          titre="Valeur par catégorie"
          icone={Shapes}
          couleur="bg-primaire"
          total={synthese.valeurTotale}
          lignes={synthese.parCategorie.map((c) => ({
            cle: c.categorie,
            libelle: LIBELLES_CATEGORIE[c.categorie],
            valeur: c.valeur,
          }))}
        />
      </div>
    </div>
  );
}

const TONS_INDICATEUR = {
  neutre: "text-miel-texte bg-miel-fond",
  danger: "text-danger bg-danger-fond",
  succes: "text-succes bg-succes-fond",
} as const;

function Indicateur(props: {
  libelle: string;
  icone: LucideIcon;
  valeur: ReactNode;
  ton?: keyof typeof TONS_INDICATEUR;
  href?: string;
  className?: string;
  misEnAvant?: boolean;
}) {
  const Icone = props.icone;
  const ton = props.ton ?? "neutre";
  const contenu = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-semibold text-texte-doux">{props.libelle}</span>
        <span
          className={cx(
            "size-9 shrink-0 place-items-center rounded-lg",
            // Sur téléphone, les petites cartes (3 par ligne) n'affichent pas l'icône.
            props.misEnAvant ? "grid" : "hidden sm:grid",
            TONS_INDICATEUR[ton],
          )}
        >
          <Icone aria-hidden className="size-5" />
        </span>
      </span>
      <span
        className={cx(
          "mt-1 block font-titre font-bold tabular-nums",
          props.misEnAvant ? "text-3xl" : "text-2xl",
          ton === "danger" && "text-danger",
        )}
      >
        {props.valeur}
      </span>
      {props.href && (
        <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primaire">
          Voir<span className="hidden sm:inline"> la liste</span>
          <ArrowRight aria-hidden className="size-4" />
        </span>
      )}
    </>
  );
  const classes = cx(
    "block min-w-0 rounded-xl border bg-surface p-3 shadow-carte sm:p-4",
    ton === "danger" ? "border-danger/50" : "border-trait",
    props.misEnAvant && "border-l-4 border-l-miel",
    props.href && "transition-colors hover:bg-surface-creuse",
    props.className,
  );
  return props.href ? (
    <Link href={props.href} className={classes}>
      {contenu}
    </Link>
  ) : (
    <div className={classes}>{contenu}</div>
  );
}

function ApercuAlertes({ alertes }: { alertes: Alerte[] }) {
  const reste = alertes.length - ALERTES_EN_APERCU;
  return (
    <section
      aria-labelledby="titre-alertes"
      className="rounded-xl border border-danger/50 bg-danger-fond p-4 sm:p-5"
    >
      <h2
        id="titre-alertes"
        className="flex items-center gap-2 font-titre text-lg font-semibold text-danger"
      >
        <TriangleAlert aria-hidden className="size-5" />À réapprovisionner
      </h2>
      <ul className="mt-3 space-y-2">
        {alertes.slice(0, ALERTES_EN_APERCU).map((a) => (
          <li
            key={`${a.articleId}-${a.lieuId}`}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-lg bg-surface px-3 py-2"
          >
            <Link
              href={`/articles/${a.articleId}`}
              className="min-w-0 font-semibold hover:underline"
            >
              <span className="font-mono text-sm">{a.reference}</span> {a.designation}
            </Link>
            <span className="text-sm text-texte-doux tabular-nums">
              {a.lieu} · {formaterQuantiteUnite(new Decimal(a.stock), a.unite)} /{" "}
              {formaterQuantiteUnite(new Decimal(a.seuil), a.unite)}
            </span>
          </li>
        ))}
      </ul>
      <Link
        href="/alertes"
        className="mt-3 inline-flex min-h-11 items-center gap-1 font-semibold text-danger hover:underline"
      >
        {reste > 0 ? `Voir les ${alertes.length} alertes` : "Voir le détail"}
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

/** Les montants affichés sont répartis au centime : leur somme est exactement le total affiché. */
function Repartition(props: {
  titre: string;
  icone: LucideIcon;
  /** Classe de fond de la barre (token). */
  couleur: "bg-miel" | "bg-primaire";
  total: string;
  lignes: { cle: string; libelle: string; valeur: string }[];
}) {
  const total = new Decimal(props.total);
  const parts = props.lignes.map((l) => new Decimal(l.valeur));
  const ecart = ecartDeRepartition(parts, total);
  if (ecart.abs().gt("0.005")) {
    // Signe d'une incohérence en base : la répartition ne doit jamais la masquer silencieusement.
    console.warn(
      JSON.stringify({
        evenement: "ecart_repartition",
        bloc: props.titre,
        ecart: ecart.toString(),
      }),
    );
  }
  const arrondis = repartirAuCentime(parts, total);
  // Part de chaque ligne en pourcentage, pour la largeur de la barre et son libellé.
  const pourcentage = (part: Decimal) =>
    total.isZero() ? new Decimal(0) : part.dividedBy(total).times(100);

  return (
    <Carte titre={props.titre} icone={props.icone}>
      {props.lignes.length === 0 ? (
        <TexteDoux>Aucune donnée.</TexteDoux>
      ) : (
        <ul className="space-y-3">
          {props.lignes.map((l, i) => {
            const part = pourcentage(parts[i]);
            return (
              <li key={l.cle}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-semibold">{l.libelle}</span>
                  <span className="shrink-0 tabular-nums">
                    {formaterMontant(arrondis[i])}
                    <span className="ml-2 text-sm text-texte-doux">
                      {part.toDecimalPlaces(0).toString()} %
                    </span>
                  </span>
                </div>
                <div
                  aria-hidden
                  className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface-creuse"
                >
                  <div
                    className={cx("h-full rounded-full", props.couleur)}
                    style={{ width: `${part.toDecimalPlaces(2).toString()}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Carte>
  );
}
