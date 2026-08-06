import { config } from '../../config/index.js';
import { checkDatabase } from '../../shared/db/index.js';
import { logger } from '../../shared/logger/index.js';
import { calendarService } from '../calendar/calendar.service.js';

import { type HealthReport } from './health.types.js';

/**
 * Estado de las dependencias.
 *
 * La base de datos se comprueba siempre: es barata y sin ella no hay aplicación. El calendario se
 * cachea durante lo que diga la configuración, porque cada comprobación es una llamada a Google
 * —casi un segundo— y una plataforma de despliegue puede sondear esta ruta cada pocos segundos.
 */

interface CachedCalendarStatus {
  readonly reachable: boolean;
  readonly checkedAt: number;
}

let cachedCalendar: CachedCalendarStatus | null = null;

export const healthService = {
  async report(now: Date = new Date()): Promise<HealthReport> {
    const [database, calendar] = await Promise.all([
      checkDatabaseStatus(),
      calendarStatus(now, false),
    ]);

    return {
      status: overallStatus(database, calendar),
      dependencies: {
        database: database ? 'up' : 'down',
        calendar: calendar ? 'up' : 'down',
      },
    };
  },

  /**
   * Comprueba el calendario sin mirar la caché y registra el resultado. La usa el arranque: un
   * fallo aquí queda anotado como advertencia y no impide que la aplicación escuche.
   */
  async checkCalendarNow(now: Date = new Date()): Promise<boolean> {
    return calendarStatus(now, true);
  },
};

async function checkDatabaseStatus(): Promise<boolean> {
  const status = await checkDatabase();

  if (!status.ok) {
    logger.error({ reason: status.reason }, 'la base de datos no responde');
  }

  return status.ok;
}

async function calendarStatus(now: Date, force: boolean): Promise<boolean> {
  const fresh =
    cachedCalendar !== null &&
    now.getTime() - cachedCalendar.checkedAt < config.calendar.statusCacheMs;

  if (!force && fresh && cachedCalendar !== null) {
    return cachedCalendar.reachable;
  }

  const result = await calendarService.checkConnection();

  if (!result.ok) {
    // El motivo se registra aquí y no se publica: la ruta de salud es pública.
    logger.warn(
      { kind: result.error.kind, detail: result.error.message },
      'el calendario no está accesible',
    );
  }

  cachedCalendar = { reachable: result.ok, checkedAt: now.getTime() };

  return result.ok;
}

function overallStatus(database: boolean, calendar: boolean): HealthReport['status'] {
  if (!database) {
    return 'down';
  }

  return calendar ? 'ok' : 'degraded';
}

/** Solo para las pruebas: olvida el último estado conocido del calendario. */
export function forgetCalendarStatus(): void {
  cachedCalendar = null;
}
