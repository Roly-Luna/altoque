import "dotenv/config";
import path from "node:path";
import { defineConfig, env } from "prisma/config";

const here = import.meta.dirname;

export default defineConfig({
  schema: path.join(here, "prisma", "schema.prisma"),
  migrations: {
    path: path.join(here, "prisma", "migrations"),
    seed: "tsx backend/prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
