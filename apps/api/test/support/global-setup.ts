import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { config } from '../../src/config/index.js';
import { createDatabaseClient } from '../../src/shared/db/client.js';

/**
 * Prepara la base de datos de pruebas una sola vez, antes de la suite: la crea si no existe y le
 * aplica las migraciones reales, las mismas que se aplicarán en producción.
 *
 * Se aplican las migraciones en lugar de volcar el esquema directamente para que la suite detecte
 * una migración que no se puede aplicar, que es un fallo tan real como cualquier otro.
 */

const API_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const MIGRATIONS_DIR = join(API_ROOT, 'prisma', 'migrations');

/**
 * Salvaguarda: el arnés vacía tablas y aplica migraciones sin preguntar. Exigir el sufijo hace
 * imposible que una variable mal puesta lo lance contra la base de desarrollo.
 */
const REQUIRED_SUFFIX = '_test';

const MAINTENANCE_DATABASE = 'postgres';

export default async function setup(): Promise<void> {
  const url = new URL(config.db.url);
  const database = decodeURIComponent(url.pathname.slice(1));

  if (!database.endsWith(REQUIRED_SUFFIX)) {
    throw new Error(
      `La base de datos de pruebas es «${database}» y su nombre debe terminar en ` +
        `«${REQUIRED_SUFFIX}». Revisa DATABASE_URL en apps/api/.env.test.`,
    );
  }

  await ensureDatabaseExists(url, database);

  const client = createDatabaseClient(config.db);
  try {
    if (await hasPendingMigrations(client)) {
      applyMigrations();
    }
  } finally {
    await client.$disconnect();
  }
}

/**
 * Postgres no admite `CREATE DATABASE IF NOT EXISTS`, así que hay que preguntar antes. La consulta
 * va contra la base de mantenimiento, la única que existe con seguridad.
 */
async function ensureDatabaseExists(url: URL, database: string): Promise<void> {
  const maintenanceUrl = new URL(url.href);
  maintenanceUrl.pathname = `/${MAINTENANCE_DATABASE}`;

  const client = createDatabaseClient({
    url: maintenanceUrl.href,
    healthcheckTimeoutMs: config.db.healthcheckTimeoutMs,
  });

  try {
    const existing = await client.$queryRaw<
      Array<{ datname: string }>
    >`SELECT datname FROM pg_database WHERE datname = ${database}`;

    if (existing.length === 0) {
      // El nombre no puede ir como parámetro en una sentencia de creación, y ya se ha comprobado
      // que termina en el sufijo exigido.
      await client.$executeRawUnsafe(`CREATE DATABASE "${database}"`);
    }
  } finally {
    await client.$disconnect();
  }
}

/**
 * Arrancar la CLI de Prisma cuesta unos diez segundos aunque no haya nada que aplicar, y eso se
 * pagaría en cada ejecución de la suite. Comparar lo que hay en disco con lo que la base dice
 * tener aplicado es inmediato y evita la llamada en el caso habitual.
 *
 * Se comparan nombres, no contenidos: una migración ya aplicada no se edita, se añade otra.
 */
async function hasPendingMigrations(
  client: ReturnType<typeof createDatabaseClient>,
): Promise<boolean> {
  const onDisk = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  let applied: string[];
  try {
    const rows = await client.$queryRaw<
      Array<{ migration_name: string }>
    >`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
    applied = rows.map((row) => row.migration_name);
  } catch {
    // La tabla no existe todavía: la base está recién creada y falta aplicarlo todo.
    return true;
  }

  return onDisk.some((migration) => !applied.includes(migration));
}

function applyMigrations(): void {
  const result = spawnSync(process.execPath, [prismaBin(), 'migrate', 'deploy'], {
    cwd: API_ROOT,
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(
      `No se han podido aplicar las migraciones a la base de pruebas:\n${result.stdout ?? ''}${result.stderr ?? ''}`,
    );
  }
}

/**
 * Se invoca el ejecutable de Prisma directamente en lugar de a través de `npx`, para no depender
 * de cómo el gestor de paquetes haya colocado los enlaces.
 */
function prismaBin(): string {
  const require = createRequire(import.meta.url);
  const manifestPath = require.resolve('prisma/package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    bin: string | Record<string, string>;
  };
  const entry = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin['prisma'];

  if (entry === undefined) {
    throw new Error('El paquete `prisma` no declara un ejecutable que poder invocar.');
  }

  return join(dirname(manifestPath), entry);
}
