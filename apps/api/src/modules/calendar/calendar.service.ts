import { err, ok, type CalendarAccess, type CalendarSummary } from '../../shared/agent/index.js';

import { getCalendarClient, getCalendarId, getRequestTimeoutMs } from './calendar.client.js';
import { toCalendarFailure } from './calendar.errors.js';

/**
 * Acceso al calendario compartido.
 *
 * Cumple el contrato `CalendarAccess` que declara `shared/agent`, y esa anotación no es adorno: si
 * el contrato cambia porque la fase siguiente añade operaciones sobre eventos, este archivo deja
 * de compilar hasta implementarlas.
 *
 * No lanza. Devuelve un resultado, porque un calendario inaccesible es una situación prevista —la
 * aplicación arranca igual y lo refleja en su estado de salud—, no un imprevisto.
 */
export const calendarService: CalendarAccess = {
  async checkConnection() {
    try {
      const response = await getCalendarClient().calendars.get(
        { calendarId: getCalendarId() },
        { timeout: getRequestTimeoutMs() },
      );

      return ok(toSummary(response.data));
    } catch (error) {
      return err(toCalendarFailure(error));
    }
  },
};

function toSummary(data: {
  id?: string | null;
  summary?: string | null;
  timeZone?: string | null;
}): CalendarSummary {
  return {
    id: data.id ?? getCalendarId(),
    name: data.summary ?? '',
    timeZone: data.timeZone ?? '',
  };
}
