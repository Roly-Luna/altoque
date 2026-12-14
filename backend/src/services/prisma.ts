// Cliente Prisma único por proceso (driver adapter de node-postgres).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "../config/env";

export type Db = PrismaClient;
export type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

const globalForPrisma = globalThis as unknown as { __altoquePrisma?: PrismaClient };

export function createPrismaClient(databaseUrl = env().DATABASE_URL): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl, max: 10 });
  return new PrismaClient({ adapter, log: ["warn", "error"] });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.__altoquePrisma) {
    globalForPrisma.__altoquePrisma = createPrismaClient();
  }
  return globalForPrisma.__altoquePrisma;
}

/**
 * Proxy perezoso: el cliente se crea en el primer uso (no al importar), lo que
 * permite compilar sin DATABASE_URL y reutilizar la conexión en desarrollo.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/** Permite a las pruebas inyectar un cliente apuntando a la BD de pruebas. */
export function setPrismaClient(client: PrismaClient) {
  globalForPrisma.__altoquePrisma = client;
}
