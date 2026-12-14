#!/usr/bin/env node
// Ejecuta un comando desde TU MÁQUINA (no dentro de Docker) usando las variables
// de .env, pero apuntando a PostgreSQL publicado en localhost (DATABASE_URL_HOST)
// y a una carpeta local de uploads. Uso: node scripts/with-host-env.mjs <cmd> [args]
//   --test  usa TEST_DATABASE_URL (base de datos de pruebas separada)
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(root, ".env");
const fileEnv = existsSync(envFile) ? dotenv.config({ path: envFile, processEnv: {} }).parsed ?? {} : {};

let args = process.argv.slice(2);
const useTestDb = args[0] === "--test";
if (useTestDb) args = args.slice(1);
if (args.length === 0) {
  console.error("Uso: node scripts/with-host-env.mjs [--test] <comando> [args...]");
  process.exit(1);
}

const env = { ...fileEnv, ...process.env };
const dbUrl = useTestDb ? env.TEST_DATABASE_URL : env.DATABASE_URL_HOST;
if (!dbUrl) {
  console.error(`Falta ${useTestDb ? "TEST_DATABASE_URL" : "DATABASE_URL_HOST"} en .env (ver .env.example).`);
  process.exit(1);
}
env.DATABASE_URL = dbUrl;
env.UPLOAD_DIR = useTestDb ? path.join(root, "tmp", "test-uploads") : (process.env.UPLOAD_DIR ?? path.join(root, "uploads"));
if (env.NODE_ENV === "production") env.NODE_ENV = "development";
env.APP_URL = process.env.APP_URL ?? "http://localhost:3000";

const child = spawn(args[0], args.slice(1), { stdio: "inherit", env, cwd: root, shell: process.platform === "win32" });
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
