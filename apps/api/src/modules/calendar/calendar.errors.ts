import { type CalendarFailure, type CalendarFailureKind } from '../../shared/agent/index.js';

/**
 * Traduce el fallo del proveedor a una de nuestras categorías.
 *
 * Se hurga en la estructura de Google **solo** para clasificar. Nada de lo que hay dentro sale de
 * esta función: el mensaje que se devuelve lo escribimos nosotros, de modo que quien consuma el
 * calendario nunca dependa de la forma de sus errores ni la vea filtrada en una respuesta.
 */

/** Google devuelve 403 tanto por falta de permiso como por exceso de uso; el motivo lo distingue. */
const RATE_LIMIT_REASONS = new Set([
  'rateLimitExceeded',
  'userRateLimitExceeded',
  'quotaExceeded',
  'dailyLimitExceeded',
]);

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const TOO_MANY_REQUESTS = 429;

const MESSAGES: Record<CalendarFailureKind, string> = {
  unauthorized: 'la credencial de la aplicación no es válida o ha dejado de serlo',
  forbidden: 'la cuenta de servicio no tiene permiso sobre ese calendario',
  not_found: 'el calendario configurado no existe o no está compartido con la cuenta de servicio',
  rate_limited: 'se ha excedido el límite de uso de la API de calendario',
  unavailable: 'el servicio de calendario no ha respondido',
};

export function toCalendarFailure(error: unknown): CalendarFailure {
  const kind = classify(error);
  return { kind, message: MESSAGES[kind] };
}

function classify(error: unknown): CalendarFailureKind {
  const status = statusOf(error);

  if (status === UNAUTHORIZED) {
    return 'unauthorized';
  }

  if (status === FORBIDDEN) {
    return hasRateLimitReason(error) ? 'rate_limited' : 'forbidden';
  }

  if (status === NOT_FOUND) {
    return 'not_found';
  }

  if (status === TOO_MANY_REQUESTS) {
    return 'rate_limited';
  }

  // Un fallo del servidor, un tiempo de espera agotado o un problema de red son lo mismo para
  // quien llama: ahora no se puede, inténtalo luego.
  return 'unavailable';
}

function statusOf(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }

  const candidate = error as {
    status?: unknown;
    code?: unknown;
    response?: { status?: unknown };
  };

  for (const value of [candidate.status, candidate.response?.status, candidate.code]) {
    if (typeof value === 'number') {
      return value;
    }
  }

  return null;
}

function hasRateLimitReason(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as {
    errors?: unknown;
    response?: { data?: { error?: { errors?: unknown } } };
  };
  const entries = candidate.response?.data?.error?.errors ?? candidate.errors;

  if (!Array.isArray(entries)) {
    return false;
  }

  return entries.some((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      return false;
    }
    const reason = (entry as { reason?: unknown }).reason;
    return typeof reason === 'string' && RATE_LIMIT_REASONS.has(reason);
  });
}
