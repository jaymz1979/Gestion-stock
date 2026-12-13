import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

/** Texte : Source Sans 3, sans-serif humaniste très lisible sur téléphone. */
const policeTexte = localFont({
  src: "./polices/source-sans-3.woff2",
  weight: "200 900",
  variable: "--police-texte",
  display: "swap",
});

/** Titres : Bitter, serif à empattements épais (esprit atelier, étiquette d'outillage). */
const policeTitre = localFont({
  src: "./polices/bitter.woff2",
  weight: "100 900",
  variable: "--police-titre",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gestion de stock",
  description: "Stock, valeur et alertes pour la quincaillerie",
};

export const viewport: Viewport = {
  // Barre du bas au-dessus de la zone de geste iOS (env(safe-area-inset-*)).
  viewportFit: "cover",
  // Valeurs de --fond (globals.css) ; cohérence vérifiée par scripts/contrastes.mjs.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5efe3" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1510" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${policeTexte.variable} ${policeTitre.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
