import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // El código de servidor (BD, sesión, secretos) nunca se importa en componentes del navegador.
    files: ["src/components/**/*.tsx", "src/lib/**/*.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": ["error", { patterns: [{ group: ["@/server/*"], allowTypeImports: true, message: "Los componentes de cliente no pueden importar src/server." }] }],
    },
  },
  globalIgnores([
    "node_modules/**",
    ".next/**",
    ".amplify/**",
    ".github/modernize/.runtime/**",
    "next-env.d.ts",
    "coverage/**",
    "tmp/**",
    // Código anterior (se elimina en esta rama).
    "frontend/**",
    "backend/**",
    "shared/**",
    "scripts/build-scripts.mjs",
    "scripts/with-host-env.mjs",
  ]),
]);
