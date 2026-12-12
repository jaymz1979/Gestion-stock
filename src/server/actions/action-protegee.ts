import type { Resultat } from "@/domain/resultat";
import type { Db } from "@/server/db/client";
import { codePostgres } from "@/server/db/erreurs";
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
  /** Message fixe, ou construit à partir du résultat (ex. le nouveau stock). */
  messageSucces: string | ((valeur: T) => string);
  /** Route à rafraîchir après un succès. */
  revalider: string;
};

export type ActionFormulaire = (
  etat: EtatFormulaire,
  formData: FormData,
) => Promise<EtatFormulaire>;

export const MESSAGE_ERREUR_TECHNIQUE = "Une erreur technique est survenue. Réessayez.";

const LONGUEUR_MAX_MESSAGE = 200;

/**
 * Description d'une erreur sans donnée sensible : pour une erreur de base, uniquement
 * le code SQLSTATE (le message contient la requête SQL et les saisies de l'utilisateur) ;
 * sinon, un message tronqué.
 */
export function descriptionSure(erreur: unknown): Record<string, string> {
  const type = erreur instanceof Error ? erreur.name : typeof erreur;
  const code = codePostgres(erreur);
  if (code) return { type, codePostgres: code };
  const message = erreur instanceof Error ? erreur.message : String(erreur);
  return { type, message: message.slice(0, LONGUEUR_MAX_MESSAGE) };
}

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
        const { messageSucces } = definition;
        const message =
          typeof messageSucces === "function" ? messageSucces(resultat.valeur) : messageSucces;
        return { statut: "succes", message };
      } catch (erreur) {
        dependances.relancerErreurFramework(erreur);
        dependances.journaliser({
          evenement: "erreur_action",
          action: definition.nom,
          ...descriptionSure(erreur),
        });
        return { statut: "erreur", message: MESSAGE_ERREUR_TECHNIQUE };
      }
    };
  };
}
