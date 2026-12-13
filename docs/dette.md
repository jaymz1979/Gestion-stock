# Dette technique

| Sév. | Dette | Origine | Impact | Décision | Quadrant |
|---|---|---|---|---|---|
| 🟡 | Règle de dépendance contrôlée sur les **imports directs** seulement : un relais transitif (module autorisé qui réexporte `server/db`, p. ex. via `server/auth`) n'est pas détecté. | PR #17, ADR-0005 | Faible : 0 relais aujourd'hui ; point de revue tech lead | Outil de graphe (dependency-cruiser, option C de l'ADR-0005) si le cas apparaît ou si le tableau dépasse ~10 lignes | Délibérée, prudente |
| 💡 | `avecDb` (`src/server/lectures.ts`) : une fonction **surchargée** ne garderait que sa dernière signature. | PR #17 (revue tech lead) | Nul aujourd'hui : aucun des 10 services de lecture n'est surchargé | Documenté en JSDoc ; liaison explicite écrite à la main si un service surchargé apparaît | Délibérée, prudente |
