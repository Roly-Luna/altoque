// Aplica migrations/*.sql en orden, igual que Amplify al desplegar: cada archivo en su
// propia transacción y una sola vez. Solo para LOCAL (en Amplify las aplica el deploy).
// Uso: npm run db:migrate   (usa DATABASE_URL o, si se pasa --test, TEST_DATABASE_URL)
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const url = process.argv.includes("--test") ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL (o TEST_DATABASE_URL con --test).");
  process.exit(1);
}

const dir = path.resolve("migrations");
const files = (await readdir(dir)).filter((f) => /^\d{14}_[\w-]+\.sql$/.test(f)).sort();
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS _local_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await client.query("SELECT name FROM _local_migrations")).rows.map((r) => r.name));
  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(path.join(dir, file), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO _local_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`✔ ${file}`);
      applied++;
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`✖ ${file}: ${error.message}`);
      process.exitCode = 1;
      break;
    }
  }
  if (!applied && !process.exitCode) console.log("Migraciones al día.");
} finally {
  await client.end();
}
