/**
 * Resultado explícito, sin biblioteca. Una herramienta que falla no lanza: devuelve el fallo, para
 * que el bucle del agente pueda contárselo al modelo y seguir en lugar de interrumpirse.
 */
export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}
