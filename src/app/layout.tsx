import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { LienAlertes } from "@/components/lien-alertes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestion de stock",
  description: "Stock, valeur et alertes pour la quincaillerie",
};

const LIENS = [
  { href: "/stock", libelle: "Stock" },
  { href: "/articles", libelle: "Articles" },
  { href: "/lieux", libelle: "Lieux" },
  { href: "/entrees", libelle: "Entrées" },
  { href: "/sorties", libelle: "Sorties" },
  { href: "/transferts", libelle: "Transferts" },
  { href: "/historique", libelle: "Historique" },
] as const;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-black/10 dark:border-white/15">
          <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
            <span className="font-semibold">Gestion de stock</span>
            {LIENS.map((lien) => (
              <Link key={lien.href} href={lien.href} className="text-sm hover:underline">
                {lien.libelle}
              </Link>
            ))}
            <Suspense>
              <LienAlertes />
            </Suspense>
            <Suspense>
              <BoutonDeconnexion />
            </Suspense>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
