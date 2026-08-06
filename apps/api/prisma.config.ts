import { existsSync } from 'node:fs';

import { defineConfig, env } from 'prisma/config';

/**
 * Configuración de la **CLI** de Prisma: `generate`, `migrate`, `studio`. No la carga la
 * aplicación, que obtiene su conexión de `src/config` y se la entrega al adaptador.
 *
 * `env()` es el ayudante de la propia CLI: falla con un mensaje claro si la variable no está, y
 * evita que este archivo toque `process.env`, que sigue reservado a `src/config`.
 */

const LOCAL_ENV_FILE = '.env';

// En un clon recién hecho, o en integración continua, no hay archivo local: las variables las
// aporta el entorno. `loadEnvFile` respeta lo ya definido, así que exportar `DATABASE_URL` gana
// sobre el archivo y el arnés de pruebas puede apuntar a su propia base.
if (existsSync(LOCAL_ENV_FILE)) {
  process.loadEnvFile(LOCAL_ENV_FILE);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
