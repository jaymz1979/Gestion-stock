import { lireSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { compterAlertes } from "@/server/services/alertes-service";
import { cx } from "@/components/ui/classes";

/** RG-32 : pastille du menu avec le nombre d'alertes en cours (connecté uniquement). */
export async function BadgeAlertes({ className }: { className?: string }) {
  if (!(await lireSession())) return null;
  const nombre = await compterAlertes(getDb());
  if (nombre === 0) return null;
  return (
    <span
      className={cx(
        "min-w-5 rounded-full bg-danger px-1.5 text-center text-xs leading-5 font-bold text-surface tabular-nums",
        className,
      )}
    >
      {nombre}
      <span className="sr-only"> en cours</span>
    </span>
  );
}
