import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

export function creerDb(url: string): { db: Db; pool: Pool } {
  const pool = new Pool({ connectionString: url, max: 5 });
  return { db: drizzle(pool, { schema }), pool };
}

const globalPourDb = globalThis as unknown as { db?: Db };

/** Instance unique (réutilisée entre les rechargements à chaud en développement). */
export function getDb(): Db {
  if (!globalPourDb.db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL n'est pas définie");
    globalPourDb.db = creerDb(url).db;
  }
  return globalPourDb.db;
}
