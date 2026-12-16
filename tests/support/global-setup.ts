// Prepara la BD de pruebas desde cero aplicando migrations/*.sql (como Amplify).
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Define TEST_DATABASE_URL (BD separada) para las pruebas de integración.");
  if (url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL no puede ser la misma BD que DATABASE_URL.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    const dir = path.resolve("migrations");
    for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
      await client.query(await readFile(path.join(dir, file), "utf8"));
    }
  } finally {
    await client.end();
  }
}
