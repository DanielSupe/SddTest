import { auth, calendar, type calendar_v3 } from '@googleapis/calendar';

import { config } from '../../config/index.js';

/**
 * Única pieza que construye el cliente de Google.
 *
 * Es deliberadamente delgada: aquí no hay lógica, solo el cableado. Eso la convierte en la costura
 * que las pruebas sustituyen, de modo que la traducción de errores —que sí es lógica— se puede
 * ejercitar sin red ni credenciales reales.
 */

/** Permiso mínimo para leer y escribir eventos del calendario compartido. */
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar';

let cached: calendar_v3.Calendar | null = null;

/**
 * El cliente se construye una sola vez y se reutiliza. La biblioteca guarda internamente el token
 * y lo renueva cuando caduca; crear uno nuevo por petición tiraría ese trabajo a la basura.
 */
export function getCalendarClient(): calendar_v3.Calendar {
  cached ??= calendar({
    version: 'v3',
    auth: new auth.JWT({
      email: config.calendar.serviceAccount.clientEmail,
      key: config.calendar.serviceAccount.privateKey,
      scopes: [CALENDAR_SCOPE],
    }),
  });

  return cached;
}

/** Identificador del calendario sobre el que opera la aplicación. Siempre el mismo, y de config. */
export function getCalendarId(): string {
  return config.calendar.id;
}

/** Tiempo máximo que se espera a una llamada antes de darla por perdida. */
export function getRequestTimeoutMs(): number {
  return config.calendar.requestTimeoutMs;
}
