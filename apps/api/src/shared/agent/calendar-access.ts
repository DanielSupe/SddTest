import { type Result } from './result.js';

/**
 * Contrato del acceso al calendario, visto por quien lo consume.
 *
 * Vive aquí y no en `modules/calendar/` porque `ToolContext` lo transporta, y `shared/` no puede
 * depender de un módulo. El servicio de la sección 9 lo satisface de forma estructural: si deja de
 * cumplirlo, el compilador lo dice en el punto donde se construye el contexto.
 *
 * Hoy declara solo la comprobación de conexión, que es lo único que existe. Las operaciones sobre
 * eventos —listar, crear, modificar, borrar— se añaden a este mismo contrato cuando lleguen las
 * herramientas del asistente.
 */

export const CALENDAR_FAILURE_KINDS = [
  'unauthorized',
  'forbidden',
  'not_found',
  'rate_limited',
  'unavailable',
] as const;

export type CalendarFailureKind = (typeof CALENDAR_FAILURE_KINDS)[number];

export interface CalendarFailure {
  readonly kind: CalendarFailureKind;
  /** Para la traza. No se envía tal cual a quien usa la aplicación. */
  readonly message: string;
}

export interface CalendarSummary {
  readonly id: string;
  readonly name: string;
  readonly timeZone: string;
}

export interface CalendarAccess {
  checkConnection(): Promise<Result<CalendarSummary, CalendarFailure>>;
}
