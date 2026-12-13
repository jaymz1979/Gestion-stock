"use client";

import Ban from "lucide-react/icons/ban";
import Pencil from "lucide-react/icons/pencil";
import Plus from "lucide-react/icons/plus";
import { useActionState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Bouton } from "@/components/ui/bouton";
import { Champ, ChampTexte } from "@/components/ui/champ";
import { NOM_LIEU_MAX } from "@/domain/lieu";
import { creerLieuAction, desactiverLieuAction, renommerLieuAction } from "@/server/actions/lieux";
import { ETAT_INITIAL } from "@/server/actions/etat";

export function FormulaireNouveauLieu() {
  const [etat, action, enCours] = useActionState(creerLieuAction, ETAT_INITIAL);
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Champ libelle="Nom du lieu" className="flex-[1_1_14rem]">
          <ChampTexte name="nom" required maxLength={NOM_LIEU_MAX} placeholder="ex. Dépôt Nord" />
        </Champ>
        <Bouton icone={Plus} disabled={enCours}>
          Ajouter
        </Bouton>
      </div>
      <MessageFormulaire etat={etat} />
    </form>
  );
}

export function ActionsLieu({ id, nom }: { id: string; nom: string }) {
  const [etatRenommage, renommer, renommageEnCours] = useActionState(
    renommerLieuAction,
    ETAT_INITIAL,
  );
  const [etatDesactivation, desactiver, desactivationEnCours] = useActionState(
    desactiverLieuAction,
    ETAT_INITIAL,
  );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <form action={renommer} className="flex min-w-0 flex-[1_1_16rem] items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <ChampTexte
            name="nom"
            defaultValue={nom}
            required
            maxLength={NOM_LIEU_MAX}
            aria-label={`Nouveau nom pour ${nom}`}
            className="w-full flex-1"
          />
          <Bouton
            variante="secondaire"
            taille="compacte"
            icone={Pencil}
            disabled={renommageEnCours}
          >
            Renommer
          </Bouton>
        </form>
        <form action={desactiver}>
          <input type="hidden" name="id" value={id} />
          <Bouton
            variante="discret"
            taille="compacte"
            icone={Ban}
            disabled={desactivationEnCours}
            aria-label={`Désactiver ${nom}`}
          >
            Désactiver
          </Bouton>
        </form>
      </div>
      <MessageFormulaire etat={etatRenommage} />
      <MessageFormulaire etat={etatDesactivation} />
    </div>
  );
}
