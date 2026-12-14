// Pruebas de Al Toque.
//  - unit:        lógica pura (tema/LocalStorage, formato, tabla de posiciones, CSV/PDF).
//  - integration: servicios reales contra PostgreSQL (TEST_DATABASE_URL, BD separada).
// Ejecutar con `npm test` (usa scripts/with-host-env.mjs --test para apuntar a la BD de pruebas).
import path from "node:path";
import { defineConfig } from "vitest/config";

const root = import.meta.dirname;

const alias = {
  "@backend": path.join(root, "backend/src"),
  "@shared": path.join(root, "shared"),
  "@": path.join(root, "frontend"),
  "server-only": path.join(root, "backend/tests/support/server-only.ts"),
};

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["backend/tests/unit/**/*.test.ts", "frontend/tests/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["backend/tests/integration/**/*.test.ts"],
          environment: "node",
          env: { NODE_ENV: "test" },
          globalSetup: ["backend/tests/support/global-setup.ts"],
          setupFiles: ["backend/tests/support/setup.ts"],
          // Todas las suites comparten una BD: se ejecutan en serie.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
