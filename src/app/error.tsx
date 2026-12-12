"use client";

/** Erreur technique inattendue : message neutre, sans détail interne, avec possibilité de réessayer. */
export default function Erreur({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">Une erreur technique est survenue</h1>
      <p className="text-sm opacity-80">
        L&apos;opération n&apos;a pas pu aboutir. Réessayez dans un instant.
      </p>
      <button className="bouton" onClick={() => retry()}>
        Réessayer
      </button>
    </section>
  );
}
