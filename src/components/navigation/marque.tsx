import Warehouse from "lucide-react/icons/warehouse";
import Link from "next/link";
import { cx } from "@/components/ui/classes";

/** Logo et nom de l'application ; `inverse` sur le fond noyer du menu latéral. */
export function Marque({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link
      href="/stock"
      className={cx(
        "inline-flex min-h-11 items-center gap-2.5 rounded-lg",
        inverse && "focus-visible:outline-focus-inverse",
      )}
    >
      <span className="grid size-9 place-items-center rounded-lg bg-miel text-surface">
        <Warehouse aria-hidden className="size-5" />
      </span>
      <span className="leading-tight">
        <span
          className={cx(
            "block font-titre text-lg font-bold",
            inverse ? "text-sur-noyer" : "text-texte",
          )}
        >
          Gestion de stock
        </span>
        <span className={cx("block text-sm", inverse ? "text-sur-noyer-doux" : "text-texte-doux")}>
          Quincaillerie · Jardin
        </span>
      </span>
    </Link>
  );
}
