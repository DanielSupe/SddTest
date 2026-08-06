import { existsSync } from 'node:fs';

import { defineConfig } from 'vitest/config';

const TEST_ENV_FILE = '.env.test';

if (!existsSync(TEST_ENV_FILE)) {
  throw new Error(`Falta apps/api/${TEST_ENV_FILE}. Créalo con: pnpm --filter @app/api test:env`);
}

/**
 * El entorno de pruebas se carga aquí, antes de que exista ningún proceso de trabajo, porque el
 * módulo de configuración valida al importarse y termina el proceso si algo falta.
 *
 * `loadEnvFile` no pisa lo que ya esté definido, así que en integración continua basta con
 * exportar las variables y este archivo no las machaca.
 */
process.loadEnvFile(TEST_ENV_FILE);

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['./test/support/global-setup.ts'],
    // Las pruebas comparten una única base de datos y se vacían entre casos: ejecutarlas en
    // paralelo haría que unas borraran las filas de otras.
    fileParallelism: false,
  },
});
