import "server-only";
import pg from "pg";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";

// Conexión a PostgreSQL:
//  - Local (Docker): DATABASE_URL.
//  - AWS Amplify: no hay DATABASE_URL; Amplify define AMPLIFY_BACKEND_BRANCH_ARN y las
//    variables AMPLIFY_DATABASE_*, y el conector oficial entrega un token temporal como contraseña.

// Los timestamptz llegan como Date y los bigint (COUNT/SUM) como número.
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => Number(v));

const g = globalThis as unknown as { __altoquePool?: Promise<pg.Pool> };

async function createPool(): Promise<pg.Pool> {
  if (process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_BACKEND_URL) {
    const connector = createDatabaseConnector();
    // Pocas conexiones: cada instancia de cómputo de Amplify atiende pocas peticiones a la vez.
    return new pg.Pool({ ...(await connector.pgConfig()), max: 3, connectionTimeoutMillis: 8000 });
  }
  if (process.env.DATABASE_URL) {
    return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000 });
  }
  throw new Error("No hay base de datos configurada: define DATABASE_URL (local) o despliega en AWS Amplify.");
}

export function pool(): Promise<pg.Pool> {
  if (!g.__altoquePool) {
    g.__altoquePool = createPool().catch((error) => {
      g.__altoquePool = undefined;
      throw error;
    });
  }
  return g.__altoquePool;
}

export async function query<T extends pg.QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await (await pool()).query<T>(text, params);
  return result.rows;
}

export async function queryOne<T extends pg.QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}

export type Client = pg.PoolClient;

/** Ejecuta fn dentro de una transacción. */
export async function transaction<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = await (await pool()).connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export function isUniqueViolation(error: unknown, constraint?: string) {
  const e = error as { code?: string; constraint?: string };
  return e?.code === "23505" && (!constraint || e.constraint === constraint);
}

/** Solo para pruebas y scripts. */
export async function closePool() {
  if (g.__altoquePool) {
    const p = await g.__altoquePool;
    g.__altoquePool = undefined;
    await p.end();
  }
}
