export type CodeErreur =
  | "VALIDATION"
  | "INTROUVABLE"
  | "LIEU_EXISTANT"
  | "LIEU_NON_VIDE"
  | "REFERENCE_EXISTANTE"
  | "UNITE_VERROUILLEE"
  | "ARTICLE_NON_VIDE"
  | "ARTICLE_ARCHIVE"
  | "CONFLIT_VERSION"
  | "LIEU_INACTIF"
  | "CONFLIT_IDEMPOTENCE"
  | "STOCK_INSUFFISANT"
  | "DEJA_ANNULE"
  | "ANNULATION_IMPOSSIBLE";

export type ErreurMetier = { code: CodeErreur; message: string };

export type Resultat<T> = { ok: true; valeur: T } | { ok: false; erreur: ErreurMetier };

export const succes = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });

export const echec = <T = never>(code: CodeErreur, message: string): Resultat<T> => ({
  ok: false,
  erreur: { code, message },
});
