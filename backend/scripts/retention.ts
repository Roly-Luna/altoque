// Proceso de retención de datos (ver docs/DATABASE.md → Retención).
//
//   npm run retention              # simulación: solo informa qué se eliminaría
//   npm run retention -- --apply   # aplica la limpieza
//
// Dentro de Docker:
//   docker compose -f docker/docker-compose.yaml exec app node backend/dist/retention.mjs [--apply]
//
// Nunca elimina pagos, pedidos de plataforma ni auditoría.
import "dotenv/config";
import { createPrismaClient, setPrismaClient } from "../src/services/prisma";
import { runRetention } from "../src/modules/reports/retention.service";

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = createPrismaClient(process.env.DATABASE_URL!);
  setPrismaClient(prisma);
  try {
    const summary = await runRetention({ apply });
    console.log(JSON.stringify(summary, null, 2));
    if (!apply) console.log("\nModo simulación: no se eliminó nada. Usa --apply para aplicar la limpieza.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("[retention] Error:", error instanceof Error ? error.message : error);
  process.exit(1);
});
