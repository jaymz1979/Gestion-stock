import CircleAlert from "lucide-react/icons/circle-alert";
import CircleCheck from "lucide-react/icons/circle-check";
import type { EtatFormulaire } from "@/server/actions/etat";

/** Retour d'une Server Action, annoncé aux lecteurs d'écran (alert / status). */
export function MessageFormulaire({ etat }: { etat: EtatFormulaire }) {
  if (etat.statut === "inactif" || !etat.message) return null;
  const erreur = etat.statut === "erreur";
  const Icone = erreur ? CircleAlert : CircleCheck;
  return (
    <p
      role={erreur ? "alert" : "status"}
      className={`flex items-start gap-1.5 font-semibold ${erreur ? "text-danger" : "text-succes"}`}
    >
      <Icone aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>{etat.message}</span>
    </p>
  );
}
