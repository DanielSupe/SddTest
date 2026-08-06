import { loadLocalEnvFile } from './env-file.js';
import { ConfigurationError } from './errors.js';
import { loadConfig } from './load.js';
import { type AppConfig } from './types.js';

/**
 * Único punto de acceso al entorno de toda la aplicación. El resto del código importa `config`
 * desde aquí y nunca lee `process.env`.
 *
 * La validación ocurre al importar este módulo, que es lo primero que hace el arranque: si la
 * configuración no es válida, el proceso termina con el informe completo antes de que nada llegue
 * a escuchar peticiones.
 *
 * Las pruebas no importan este módulo: usan `loadConfig` de `./load.js`, que es puro.
 */

const EXIT_CODE_INVALID_CONFIGURATION = 1;

loadLocalEnvFile();

export const config: AppConfig = loadOrExit();

function loadOrExit(): AppConfig {
  try {
    return loadConfig(process.env);
  } catch (error) {
    if (!(error instanceof ConfigurationError)) {
      throw error;
    }
    process.stderr.write(`${error.message}\n`);
    process.exit(EXIT_CODE_INVALID_CONFIGURATION);
  }
}

export type { AppConfig } from './types.js';
