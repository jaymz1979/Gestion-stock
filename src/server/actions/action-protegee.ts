import type { Resultat } from "@/domain/resultat";
import type { Db } from "@/server/db/client";
import type { EtatFormulaire } from "./etat";

export type Journal = (evenement: Record<string, unknown>) => void;

/** Dépendances injectées : rend le comportement testable sans Next.js ni base (DIP). */
export type DependancesAction = {
  exigerSession: () => Promise<unknown>;
  db: () => Db;
  revalider: (chemin: string) => void;
  journaliser: Journal;
  /** Laisse passer les erreurs internes de Next.js (redirect, notFound). */
  relancerErreurFramework: (erreur: unknown) => void;
};

export type DefinitionAction<T> = {
  /** Nom technique, pour les journaux. */
  nom: string;
  executer: (db: Db, formData: FormData) => Promise<Resultat<T>>;
  messageSucces: string;
  /** Route à rafraîchir après un succès. */
  revalider: string;
};

export type ActionFormulaire = (
  etat: EtatFormulaire,
  formData: FormData,
) => Promise<EtatFormulaire>;

export const MESSAGE_ERREUR_TECHNIQUE = "Une erreur technique est survenue. Réessayez.";

/**
 * Décorateur de Server Action : impose l'authentification, traduit le résultat métier
 * en état de formulaire, et transforme toute erreur technique en message neutre journalisé.
 * Une action ne peut pas oublier le contrôle d'accès : il est appliqué par construction.
 */
export function creerFabriqueActions(dependances: DependancesAction) {
  return function actionProtegee<T>(definition: DefinitionAction<T>): ActionFormulaire {
    return async (_etat, formData) => {
      await dependances.exigerSession();
      try {
        const resultat = await definition.executer(dependances.db(), formData);
        if (!resultat.ok) return { statut: "erreur", message: resultat.erreur.message };
        dependances.revalider(definition.revalider);
        return { statut: "succes", message: definition.messageSucces };
      } catch (erreur) {
        dependances.relancerErreurFramework(erreur);
        dependances.journaliser({
          evenement: "erreur_action",
          action: definition.nom,
          erreur: erreur instanceof Error ? erreur.message : String(erreur),
        });
        return { statut: "erreur", message: MESSAGE_ERREUR_TECHNIQUE };
      }
    };
  };
}
