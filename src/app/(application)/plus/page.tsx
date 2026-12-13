import Ellipsis from "lucide-react/icons/ellipsis";
import { MenuSecondaire } from "@/components/navigation/menu-secondaire";
import { Carte } from "@/components/ui/carte";
import { EntetePage } from "@/components/ui/entete-page";

/**
 * Repli du menu « Plus » pour les navigateurs sans popover natif (Safari iOS < 17…) :
 * les écrans secondaires et la déconnexion restent accessibles sur téléphone.
 */
export default function PagePlus() {
  return (
    <div className="space-y-6">
      <EntetePage titre="Plus" icone={Ellipsis} description="Autres écrans de gestion." />
      <Carte>
        <MenuSecondaire />
      </Carte>
    </div>
  );
}
