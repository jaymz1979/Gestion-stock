import "dotenv/config";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import { creerDb } from "@/server/db/client";

/** Base de test isolée, vidée avant chaque test pour rendre les tests indépendants. */
export function utiliserDbDeTest() {
  const { db, pool } = creerDb(process.env.DATABASE_URL_TEST!);
  beforeEach(async () => {
    await db.execute(sql`truncate table mouvement, stock, article, lieu restart identity cascade`);
  });
  afterAll(async () => {
    await pool.end();
  });
  return db;
}
