import "server-only";
import { getDb, type Db } from "@/server/db/client";
import * as alertes from "@/server/services/alertes-service";
import * as articles from "@/server/services/article-service";
import * as historique from "@/server/services/historique-service";
import * as lieux from "@/server/services/lieu-service";
import * as seuils from "@/server/services/seuils-service";
import * as stock from "@/server/services/stock-service";

/**
 * Point d'entrée des lectures pour les pages et composants serveur (règle de dépendance :
 * `app` n'importe pas `server/db`). Racine de composition : lie l'instance `getDb()` aux
 * services de lecture, qui gardent `db` en paramètre (ADR-0005). Aucune logique ici.
 *
 * Limite : un service surchargé ne garderait que sa dernière signature (voir docs/dette.md).
 */
function avecDb<A extends unknown[], R>(service: (db: Db, ...args: A) => R) {
  return (...args: A): R => service(getDb(), ...args);
}

export const listerAlertes = avecDb(alertes.listerAlertes);
export const compterAlertes = avecDb(alertes.compterAlertes);
export const trouverArticle = avecDb(articles.trouverArticle);
export const rechercherArticles = avecDb(articles.rechercherArticles);
export const listerArticlesSelectionnables = avecDb(articles.listerArticlesSelectionnables);
export const consulterHistorique = avecDb(historique.consulterHistorique);
export const listerLieux = avecDb(lieux.listerLieux);
export const lireSeuils = avecDb(seuils.lireSeuils);
export const consulterStock = avecDb(stock.consulterStock);
export const syntheseStock = avecDb(stock.syntheseStock);
