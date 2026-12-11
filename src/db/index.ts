import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { __gcPool?: Pool; __gcDb?: NodePgDatabase<typeof schema> };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  const needsSsl =
    /sslmode=require/.test(connectionString) || process.env.DATABASE_SSL === "true";
  return new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
    idleTimeoutMillis: 10_000,
    ssl: needsSsl ? { rejectUnauthorized: process.env.DATABASE_SSL_ALLOW_SELF_SIGNED !== "true" } : undefined,
  });
}

export function getDb() {
  if (!globalForDb.__gcDb) {
    globalForDb.__gcPool = createPool();
    globalForDb.__gcDb = drizzle(globalForDb.__gcPool, { schema, casing: "snake_case" });
  }
  return globalForDb.__gcDb;
}

/** Lazily-initialised database handle (so `next build` works without a database). */
export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const value = real[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(real) : value;
  },
});

export async function closeDb() {
  await globalForDb.__gcPool?.end();
  globalForDb.__gcPool = undefined;
  globalForDb.__gcDb = undefined;
}

export { schema };
