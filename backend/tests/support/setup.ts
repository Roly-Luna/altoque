// Se ejecuta antes de cada archivo de pruebas de integración.
import { afterAll } from "vitest";
import { prisma } from "@backend/services/prisma";

afterAll(async () => {
  await prisma.$disconnect();
});
