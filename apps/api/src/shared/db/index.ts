import { config } from '../../config/index.js';

import { createDatabaseClient, pingDatabase, type DatabaseStatus } from './client.js';

/** Cliente de base de datos de la aplicación. Los servicios consultan a través de él. */
export const db = createDatabaseClient(config.db);

export function checkDatabase(): Promise<DatabaseStatus> {
  return pingDatabase(db, config.db.healthcheckTimeoutMs);
}

/** Cierre ordenado. Lo invoca el arranque al recibir la señal de terminación. */
export async function disconnectDatabase(): Promise<void> {
  await db.$disconnect();
}

export {
  createDatabaseClient,
  pingDatabase,
  type DatabaseProbe,
  type DatabaseStatus,
} from './client.js';

export { isRecordNotFound, isUniqueViolation } from './errors.js';
