import LogOut from "lucide-react/icons/log-out";
import { lireSession } from "@/server/auth/dal";
import { seDeconnecterAction } from "@/server/actions/auth";

/** Bouton de déconnexion ; l'apparence dépend de l'emplacement (menu latéral, menu « Plus »). */
export async function BoutonDeconnexion({ className }: { className: string }) {
  if (!(await lireSession())) return null;
  return (
    <form action={seDeconnecterAction}>
      <button className={className}>
        <LogOut aria-hidden className="size-5" />
        Se déconnecter
      </button>
    </form>
  );
}
