import type { ReactNode } from "react";
import { cx } from "./classes";

export type TonBadge = "neutre" | "miel" | "danger" | "succes";

const TONS: Record<TonBadge, string> = {
  neutre: "bg-surface-creuse text-texte",
  miel: "bg-miel-fond text-miel-texte",
  danger: "bg-danger-fond text-danger",
  succes: "bg-succes-fond text-succes",
};

export function Badge(props: { ton?: TonBadge; className?: string; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap",
        TONS[props.ton ?? "neutre"],
        props.className,
      )}
    >
      {props.children}
    </span>
  );
}
