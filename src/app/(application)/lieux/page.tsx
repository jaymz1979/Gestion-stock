import MapPin from "lucide-react/icons/map-pin";
import Plus from "lucide-react/icons/plus";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement, TexteDoux } from "@/components/ui/texte";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerLieux } from "@/server/services/lieu-service";
import { ActionsLieu, FormulaireNouveauLieu } from "./formulaires";

export default function PageLieux() {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="Lieux de stockage"
        icone={MapPin}
        description="Magasin, dépôts, réserves : là où le stock est rangé."
      />
      <Carte titre="Nouveau lieu" icone={Plus}>
        <FormulaireNouveauLieu />
      </Carte>
      <Suspense fallback={<Chargement />}>
        <ListeLieux />
      </Suspense>
    </div>
  );
}

async function ListeLieux() {
  await exigerSession();
  const lieux = await listerLieux(getDb(), { inclureInactifs: true });
  if (lieux.length === 0) return <TexteDoux>Aucun lieu pour l&apos;instant.</TexteDoux>;
  return (
    <ul className="space-y-3" aria-label="Lieux">
      {lieux.map((lieu) => (
        <li
          key={lieu.id}
          className={`rounded-xl border border-trait p-4 shadow-carte ${lieu.actif ? "bg-surface" : "bg-surface-creuse"}`}
        >
          <p className="mb-2 flex flex-wrap items-center gap-2 font-titre text-lg font-semibold">
            <MapPin aria-hidden className="size-5 text-miel-texte" />
            {lieu.nom}
            {!lieu.actif && <Badge>Désactivé</Badge>}
          </p>
          {lieu.actif && <ActionsLieu id={lieu.id} nom={lieu.nom} />}
        </li>
      ))}
    </ul>
  );
}
