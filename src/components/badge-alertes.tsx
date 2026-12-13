import { lireSession } from "@/server/auth/dal";
import { compterAlertes } from "@/server/lectures";
import { cx } from "@/components/ui/classes";

/** RG-32 : pastille du menu avec le nombre d'alertes en cours (connecté uniquement). */
export async function BadgeAlertes({ className }: { className?: string }) {
  if (!(await lireSession())) return null;
  const nombre = await compterAlertes();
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
