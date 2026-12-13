import type { LucideIcon } from "lucide-react";
import ArrowDownToLine from "lucide-react/icons/arrow-down-to-line";
import ArrowLeftRight from "lucide-react/icons/arrow-left-right";
import ArrowUpFromLine from "lucide-react/icons/arrow-up-from-line";
import Boxes from "lucide-react/icons/boxes";
import History from "lucide-react/icons/history";
import LayoutDashboard from "lucide-react/icons/layout-dashboard";
import MapPin from "lucide-react/icons/map-pin";
import TriangleAlert from "lucide-react/icons/triangle-alert";

export type LienNavigation = {
  href:
    | "/stock"
    | "/entrees"
    | "/sorties"
    | "/alertes"
    | "/transferts"
    | "/historique"
    | "/articles"
    | "/lieux"
    | "/plus";
  libelle: string;
  /** Libellé court de la barre du bas (téléphone). */
  libelleCourt?: string;
  icone: LucideIcon;
};

/** Entrées de la barre du bas sur téléphone (les gestes du quotidien), et en tête du menu latéral. */
export const LIENS_PRINCIPAUX: readonly LienNavigation[] = [
  { href: "/stock", libelle: "Tableau de bord", libelleCourt: "Stock", icone: LayoutDashboard },
  { href: "/entrees", libelle: "Entrées", icone: ArrowDownToLine },
  { href: "/sorties", libelle: "Sorties", icone: ArrowUpFromLine },
  { href: "/alertes", libelle: "Alertes", icone: TriangleAlert },
];

/** Entrées regroupées sous « Plus » sur téléphone. */
export const LIENS_SECONDAIRES: readonly LienNavigation[] = [
  { href: "/transferts", libelle: "Transferts", icone: ArrowLeftRight },
  { href: "/historique", libelle: "Historique", icone: History },
  { href: "/articles", libelle: "Articles", icone: Boxes },
  { href: "/lieux", libelle: "Lieux", icone: MapPin },
];

/** Une entrée est active sur sa page et ses sous-pages (ex. /articles/[id]). */
export const estActif = (href: string, chemin: string | null) =>
  chemin !== null && (chemin === href || chemin.startsWith(`${href}/`));
