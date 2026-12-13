import CircleAlert from "lucide-react/icons/circle-alert";
import CircleCheck from "lucide-react/icons/circle-check";
import Info from "lucide-react/icons/info";
import type { ReactNode } from "react";
import { cx } from "./classes";

export type TonEncart = "info" | "succes" | "danger";

const TONS = {
  info: { classes: "border-trait bg-surface-creuse text-texte", icone: Info },
  succes: { classes: "border-succes/40 bg-succes-fond text-succes", icone: CircleCheck },
  danger: { classes: "border-danger/40 bg-danger-fond text-danger", icone: CircleAlert },
} as const;

/** Message mis en avant (succès, erreur, information), avec icône décorative. */
export function Encart(props: {
  ton?: TonEncart;
  role?: "status" | "alert";
  className?: string;
  children: ReactNode;
}) {
  const { classes, icone: Icone } = TONS[props.ton ?? "info"];
  return (
    <div
      role={props.role}
      className={cx(
        "flex items-start gap-2 rounded-lg border p-3 text-base",
        classes,
        props.className,
      )}
    >
      <Icone aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">{props.children}</div>
    </div>
  );
}
