import { lireSession } from "@/server/auth/dal";
import { seDeconnecterAction } from "@/server/actions/auth";

export async function BoutonDeconnexion() {
  if (!(await lireSession())) return null;
  return (
    <form action={seDeconnecterAction} className="ml-auto">
      <button className="text-sm whitespace-nowrap hover:underline">Se déconnecter</button>
    </form>
  );
}
