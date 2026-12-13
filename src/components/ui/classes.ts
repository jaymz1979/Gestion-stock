/** Concatène des classes en ignorant les valeurs vides (sans dépendance externe). */
export const cx = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");
