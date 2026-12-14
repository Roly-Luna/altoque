// Prepara la BD de pruebas: aplica las migraciones versionadas (las mismas que
// usa Docker). Se niega a correr si DATABASE_URL no parece una BD de pruebas,
// para no borrar nunca los datos de desarrollo.
import { execFileSync } from "node:child_process";
import path from "node:path";

export default function setup() {
  const url = process.env.DATABASE_URL ?? "";
  const dbName = url.split("?")[0]!.split("/").pop() ?? "";
  if (!dbName.endsWith("_test")) {
    throw new Error(
      `Las pruebas de integración requieren una BD cuyo nombre termine en "_test" (recibido: "${dbName}"). ` +
        "Ejecuta `npm test`, que usa TEST_DATABASE_URL.",
    );
  }
  const root = path.resolve(import.meta.dirname, "../../..");
  execFileSync(
    process.execPath,
    [path.join(root, "node_modules/prisma/build/index.js"), "migrate", "deploy", "--config", "backend/prisma.config.ts"],
    { cwd: root, stdio: "inherit", env: process.env },
  );
}
