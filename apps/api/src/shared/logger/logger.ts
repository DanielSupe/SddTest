import { pino, type DestinationStream, type Logger } from 'pino';

import { type LoggingSection } from '../../config/types.js';

/**
 * Campos que nunca deben acabar en una traza, aunque alguien registre un objeto entero por
 * comodidad.
 *
 * Deliberadamente no se oculta `code`, que sería demasiado amplio: es el nombre del código estable
 * de los errores de aplicación, y taparlo dejaría las trazas de fallo sin la información que las
 * hace útiles. El código de registro se nombra `registrationCode`, que sí es inequívoco.
 */
const SECRET_FIELDS = [
  'password',
  'passwordHash',
  'privateKey',
  'private_key',
  'registrationCode',
  'secret',
  'sessionToken',
  'token',
  'tokenPepper',
];

/**
 * `campo` cubre la raíz y `*.campo` un nivel de anidamiento, que es hasta donde llega la sintaxis
 * de pino. Registrar objetos más profundos exige elegir qué se registra, no volcarlos enteros.
 */
const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  ...SECRET_FIELDS,
  ...SECRET_FIELDS.map((field) => `*.${field}`),
];

const CENSOR = '[oculto]';

/**
 * Construye el registro de actividad a partir de la configuración. Puro: no lee el entorno ni
 * depende del singleton, de modo que se puede probar dirigiendo la salida a un destino propio.
 *
 * El formato legible se resuelve con un transporte, que abre un hilo aparte. Por eso, cuando se
 * indica un destino explícito —pruebas, o una salida ya resuelta— se ignora: pino no admite las
 * dos cosas a la vez.
 */
export function createLogger(logging: LoggingSection, destination?: DestinationStream): Logger {
  const options = {
    level: logging.level,
    redact: { paths: REDACTED_PATHS, censor: CENSOR },
  };

  if (destination !== undefined) {
    return pino(options, destination);
  }

  if (logging.pretty) {
    return pino({
      ...options,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:standard' },
      },
    });
  }

  return pino(options);
}

export type { Logger };
