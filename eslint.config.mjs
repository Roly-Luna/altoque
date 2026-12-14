import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: { next: { rootDir: "frontend/" } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }],
    },
  },
  {
    // El backend nunca debe importarse desde componentes de cliente.
    files: ["frontend/components/**/*.tsx", "frontend/hooks/**/*.ts"],
    ignores: ["frontend/components/layout/site-header.tsx", "frontend/components/events/event-row.tsx", "frontend/components/dashboard/payments-section.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@backend/*", "!@backend/modules/*/*.service"], message: "Los componentes de cliente no pueden importar el backend." }] }],
    },
  },
  globalIgnores([
    "node_modules/**",
    "frontend/.next/**",
    "frontend/next-env.d.ts",
    "backend/src/generated/**",
    "backend/dist/**",
    "coverage/**",
    "uploads/**",
    "tmp/**",
  ]),
]);
