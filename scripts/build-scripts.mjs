#!/usr/bin/env node
// Empaqueta los scripts de operación (seed y retención) en archivos .mjs
// autocontenidos para la imagen Docker, que no incluye TypeScript ni tsx.
// Salida: backend/dist/seed.mjs y backend/dist/retention.mjs
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

await build({
  entryPoints: {
    seed: path.join(root, "backend/prisma/seed.ts"),
    retention: path.join(root, "backend/scripts/retention.ts"),
  },
  outdir: path.join(root, "backend/dist"),
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  sourcemap: false,
  legalComments: "none",
  logLevel: "info",
  tsconfig: path.join(root, "tsconfig.json"),
  alias: {
    "server-only": path.join(root, "backend/tests/support/server-only.ts"),
  },
  // Módulos nativos: se resuelven en tiempo de ejecución desde /app/node_modules
  // (los incluye la salida standalone de Next.js).
  external: ["@node-rs/argon2", "pg", "pg-native"],
  banner: {
    js: [
      "import { createRequire as __altoqueCreateRequire } from 'node:module';",
      "const require = __altoqueCreateRequire(import.meta.url);",
    ].join("\n"),
  },
});
