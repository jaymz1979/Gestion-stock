import type { EtatFormulaire } from "@/server/actions/etat";

export function MessageFormulaire({ etat }: { etat: EtatFormulaire }) {
  if (etat.statut === "inactif" || !etat.message) return null;
  const couleur = etat.statut === "erreur" ? "text-red-600" : "text-green-700";
  return (
    <p role={etat.statut === "erreur" ? "alert" : "status"} className={`text-sm ${couleur}`}>
      {etat.message}
    </p>
  );
}
