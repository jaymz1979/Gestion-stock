import type { ReactNode } from "react";
import { cx } from "./classes";

/**
 * Tableau de données : défilement horizontal confiné au conteneur, en-tête sur fond creusé,
 * lignes séparées par un trait. Les cellules numériques utilisent la classe `num`.
 */
export function Tableau(props: { libelle?: string; className?: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        "overflow-x-auto rounded-xl border border-trait bg-surface shadow-carte",
        props.className,
      )}
    >
      <table
        aria-label={props.libelle}
        className={cx(
          "w-full text-left text-base",
          "[&_th]:bg-surface-creuse [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-sm [&_th]:font-semibold [&_th]:whitespace-nowrap",
          "[&_td]:px-3 [&_td]:py-2.5 [&_td]:align-middle",
          "[&_tbody_tr]:border-t [&_tbody_tr]:border-trait [&_tbody_tr:hover]:bg-fond",
          "[&_.num]:text-right [&_.num]:whitespace-nowrap [&_.num]:tabular-nums",
        )}
      >
        {props.children}
      </table>
    </div>
  );
}
