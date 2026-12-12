import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { creerDb } from "@/server/db/client";

/** Applique les migrations sur la base de test, une fois avant toute la suite. */
export default async function setup() {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST n'est pas définie (voir .env.example)");
  const { db, pool } = creerDb(url);
  await migrate(db, { migrationsFolder: "drizzle" });
  await pool.end();
}
