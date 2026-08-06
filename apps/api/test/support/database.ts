import { db } from '../../src/shared/db/index.js';

/**
 * Deja la base como recién migrada. Se usa entre casos: es más rápido que recrear el esquema y
 * evita que una prueba herede las filas de la anterior.
 *
 * Las tablas se preguntan a la propia base en lugar de mantenerse en una lista aquí. Una lista se
 * queda desactualizada en cuanto alguien añade una tabla, y el síntoma es de los peores: pruebas
 * que se contaminan entre sí y fallan según el orden en que se ejecuten.
 */

const MIGRATIONS_TABLE = '_prisma_migrations';

let cachedTables: string[] | null = null;

async function businessTables(): Promise<string[]> {
  cachedTables ??= (
    await db.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> ${MIGRATIONS_TABLE}
    `
  ).map((row) => row.tablename);

  return cachedTables;
}

export async function resetDatabase(): Promise<void> {
  const tables = (await businessTables()).map((table) => `"${table}"`).join(', ');

  if (tables.length === 0) {
    return;
  }

  await db.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}

export { db };
