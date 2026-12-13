import { Marque } from "@/components/navigation/marque";
import { Navigation } from "@/components/navigation/navigation";

/** Écrans de l'application (connecté) : navigation latérale (ordinateur) ou barre du bas (téléphone). */
export default function LayoutApplication({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh md:flex">
      <Navigation />
      <div className="min-w-0 flex-1">
        <header className="border-b border-trait bg-surface px-4 py-1.5 md:hidden">
          <Marque />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 md:px-8 md:pt-8 md:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
}
