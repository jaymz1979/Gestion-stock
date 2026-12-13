// Calcule les contrastes WCAG 2.2 des paires de tokens utilisées, en clair et en sombre,
// à partir des valeurs brutes de src/app/globals.css.
// Usage : node scripts/contrastes.mjs [--markdown]   (code de sortie 1 si une paire échoue)
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

const lireTokens = (bloc) =>
  Object.fromEntries([...bloc.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));

const debutSombre = css.indexOf("@media (prefers-color-scheme: dark)");
const clair = lireTokens(css.slice(css.indexOf(":root {"), debutSombre));
const sombre = lireTokens(css.slice(debutSombre, css.indexOf("@theme inline {")));

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

// [premier plan, fond, seuil, usage]
const TEXTE = 4.5;
const COMPOSANT = 3;
const PAIRES = [
  ["texte", "fond", TEXTE, "Texte courant"],
  ["texte", "surface", TEXTE, "Texte des cartes et champs"],
  ["texte", "surface-creuse", TEXTE, "En-têtes de tableau, survols"],
  ["texte-doux", "fond", TEXTE, "Texte secondaire"],
  ["texte-doux", "surface", TEXTE, "Texte secondaire en carte"],
  ["texte-doux", "surface-creuse", TEXTE, "Texte secondaire en en-tête"],
  ["primaire", "fond", TEXTE, "Liens, entrée active (mobile)"],
  ["primaire", "surface", TEXTE, "Liens en carte, nav mobile active"],
  ["sur-primaire", "primaire", TEXTE, "Bouton principal"],
  ["sur-primaire", "primaire-survol", TEXTE, "Bouton principal survolé"],
  ["miel-texte", "miel-fond", TEXTE, "Badge miel"],
  ["miel-texte", "surface", TEXTE, "Texte miel en carte"],
  ["sur-noyer", "noyer", TEXTE, "Navigation latérale"],
  ["sur-noyer-doux", "noyer", TEXTE, "Navigation latérale (secondaire)"],
  ["sur-noyer", "noyer-actif", TEXTE, "Navigation latérale (entrée active)"],
  ["danger", "surface", TEXTE, "Erreur, alerte en carte"],
  ["danger", "fond", TEXTE, "Erreur sur le fond"],
  ["danger", "danger-fond", TEXTE, "Encart d'alerte"],
  ["surface", "danger", TEXTE, "Pastille du nombre d'alertes"],
  ["succes", "succes-fond", TEXTE, "Encart de succès"],
  ["succes", "surface", TEXTE, "Message de succès"],
  ["bordure", "surface", COMPOSANT, "Bordure des champs et boutons secondaires"],
  ["bordure", "fond", COMPOSANT, "Bordure des composants sur le fond"],
  ["miel", "surface-creuse", COMPOSANT, "Barre de répartition sur sa piste"],
  ["miel", "surface", COMPOSANT, "Barre de répartition"],
  ["primaire", "surface", COMPOSANT, "Case à cocher, indicateur actif"],
  ["primaire", "surface-creuse", COMPOSANT, "Barre de répartition (catégories)"],
  ["primaire", "succes-fond", TEXTE, "Entrée active du menu « Plus », pastille d'icône"],
  ["miel-texte", "surface-creuse", TEXTE, "Icône de titre sur fond creusé"],
  ["surface", "miel", COMPOSANT, "Icône du logo"],
  ["danger", "surface-creuse", TEXTE, "Badge sur ligne archivée"],
  ["texte", "succes-fond", TEXTE, "Texte du menu « Plus »"],
  ["focus", "fond", COMPOSANT, "Indicateur de focus sur le fond"],
  ["focus", "surface", COMPOSANT, "Indicateur de focus en carte"],
  ["focus-inverse", "noyer", COMPOSANT, "Indicateur de focus (nav latérale)"],
  ["focus-inverse", "noyer-actif", COMPOSANT, "Focus sur l'entrée active (nav latérale)"],
];

// themeColor (src/app/layout.tsx) doit reprendre --fond de chaque thème : une seule source de vérité.
const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const couleurTheme = (schema) =>
  layout.match(new RegExp(`prefers-color-scheme: ${schema}\\)", color: "(#[0-9a-f]{6})"`, "i"))?.[1];
const themeColorOk =
  couleurTheme("light")?.toLowerCase() === clair.fond && couleurTheme("dark")?.toLowerCase() === sombre.fond;
if (!themeColorOk) console.error("themeColor (layout.tsx) ne correspond pas à --fond (clair et sombre)");

const markdown = process.argv.includes("--markdown");
let echecs = 0;
const lignes = PAIRES.map(([avant, arriere, seuil, usage]) => {
  const rc = ratio(clair[avant], clair[arriere]);
  const rs = ratio(sombre[avant], sombre[arriere]);
  const ok = rc >= seuil && rs >= seuil;
  if (!ok) echecs++;
  return { avant, arriere, seuil, usage, rc, rs, ok };
});

if (markdown) {
  console.log("| Paire (avant / fond) | Usage | Seuil | Clair | Sombre |");
  console.log("|---|---|---|---|---|");
  for (const l of lignes)
    console.log(
      `| \`${l.avant}\` / \`${l.arriere}\` | ${l.usage} | ${l.seuil}:1 | ${l.rc.toFixed(2)} | ${l.rs.toFixed(2)} |${l.ok ? "" : " ❌"}`,
    );
} else {
  for (const l of lignes)
    console.log(
      `${l.ok ? "ok " : "KO "} ${`${l.avant} / ${l.arriere}`.padEnd(32)} seuil ${l.seuil}  clair ${l.rc.toFixed(2).padStart(5)}  sombre ${l.rs.toFixed(2).padStart(5)}`,
    );
}
process.exit(echecs || !themeColorOk ? 1 : 0);
