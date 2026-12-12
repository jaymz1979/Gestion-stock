import { describe, expect, it, vi } from "vitest";
import { echec, succes } from "@/domain/resultat";
import type { Db } from "@/server/db/client";
import {
  creerFabriqueActions,
  MESSAGE_ERREUR_TECHNIQUE,
  type DependancesAction,
} from "@/server/actions/action-protegee";
import { ETAT_INITIAL } from "@/server/actions/etat";

class Redirection extends Error {}

function dependances(surcharge: Partial<DependancesAction> = {}) {
  return {
    exigerSession: vi.fn().mockResolvedValue({ identifiant: "gerant" }),
    db: vi.fn(() => ({}) as Db),
    revalider: vi.fn(),
    journaliser: vi.fn(),
    relancerErreurFramework: vi.fn((e: unknown) => {
      if (e instanceof Redirection) throw e;
    }),
    ...surcharge,
  };
}

const definition = (
  executer: () => Promise<ReturnType<typeof succes> | ReturnType<typeof echec>>,
) => ({
  nom: "action_test",
  executer: vi.fn(executer),
  messageSucces: "Fait",
  revalider: "/test",
});

describe("actionProtegee", () => {
  it("refuse l'appel sans session : le métier n'est jamais exécuté", async () => {
    const deps = dependances({ exigerSession: vi.fn().mockRejectedValue(new Redirection()) });
    const def = definition(async () => succes(1));

    await expect(creerFabriqueActions(deps)(def)(ETAT_INITIAL, new FormData())).rejects.toThrow(
      Redirection,
    );
    expect(def.executer).not.toHaveBeenCalled();
  });

  it("renvoie un succès et rafraîchit la route", async () => {
    const deps = dependances();

    const etat = await creerFabriqueActions(deps)(definition(async () => succes(1)))(
      ETAT_INITIAL,
      new FormData(),
    );

    expect(etat).toEqual({ statut: "succes", message: "Fait" });
    expect(deps.revalider).toHaveBeenCalledWith("/test");
  });

  it("renvoie l'erreur métier sans rafraîchir", async () => {
    const deps = dependances();

    const etat = await creerFabriqueActions(deps)(
      definition(async () => echec("INTROUVABLE", "Lieu introuvable")),
    )(ETAT_INITIAL, new FormData());

    expect(etat).toEqual({ statut: "erreur", message: "Lieu introuvable" });
    expect(deps.revalider).not.toHaveBeenCalled();
  });

  it("transforme une erreur technique en message neutre et la journalise", async () => {
    const deps = dependances();

    const etat = await creerFabriqueActions(deps)(
      definition(async () => {
        throw new Error("connexion refusée par 10.0.0.1");
      }),
    )(ETAT_INITIAL, new FormData());

    expect(etat).toEqual({ statut: "erreur", message: MESSAGE_ERREUR_TECHNIQUE });
    expect(deps.journaliser).toHaveBeenCalledWith({
      evenement: "erreur_action",
      action: "action_test",
      erreur: "connexion refusée par 10.0.0.1",
    });
  });

  it("laisse passer les erreurs internes du framework (redirect, notFound)", async () => {
    const deps = dependances();

    await expect(
      creerFabriqueActions(deps)(
        definition(async () => {
          throw new Redirection();
        }),
      )(ETAT_INITIAL, new FormData()),
    ).rejects.toThrow(Redirection);
    expect(deps.journaliser).not.toHaveBeenCalled();
  });
});
