import { type ApiErrorBody } from '@app/contracts';

/**
 * Categorías de fallo. Son cerradas y las traduce a estados HTTP el manejador de errores de la
 * capa HTTP: ningún servicio conoce códigos de estado.
 */
export const ERROR_KINDS = [
  'not_found',
  'unauthenticated',
  'forbidden',
  'invalid_input',
  'conflict',
  'rate_limited',
  'unavailable',
] as const;

export type ErrorKind = (typeof ERROR_KINDS)[number];

/** Un detalle de validación, con la misma forma que el contrato de error de la API. */
export type ErrorDetail = NonNullable<ApiErrorBody['error']['details']>[number];

/**
 * Error de aplicación.
 *
 * Separa dos cosas que suelen confundirse:
 * - `kind` decide el estado HTTP. Siete valores, y no crecen.
 * - `code` es la etiqueta estable que el cliente consulta para decidir su comportamiento. Varios
 *   códigos pueden compartir categoría.
 *
 * `message` está pensado para leerse por quien usa la aplicación. La causa original viaja en
 * `cause`, se registra en la traza y **nunca** se envía en la respuesta.
 */
export abstract class AppError extends Error {
  abstract readonly kind: ErrorKind;
  abstract readonly code: string;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export class NotFoundError extends AppError {
  readonly kind = 'not_found';
  readonly code = 'NOT_FOUND';

  constructor(resource: string, options?: { cause?: unknown }) {
    super(`No se ha encontrado ${resource}.`, options);
  }
}

export class UnauthenticatedError extends AppError {
  readonly kind = 'unauthenticated';
  readonly code = 'SESSION_REQUIRED';

  constructor(options?: { cause?: unknown }) {
    super('Necesitas iniciar sesión para hacer esto.', options);
  }
}

/**
 * El único error para **todos** los rechazos de credenciales: cuenta inexistente, contraseña
 * incorrecta, acceso revocado, código de registro erróneo, caducado o ya canjeado.
 *
 * No admite mensaje propio a propósito. Los specs exigen que esas causas sean indistinguibles
 * desde fuera, y la forma de garantizarlo es que no exista manera de diferenciarlas: si el
 * constructor aceptara un texto, alguien acabaría afinándolo «para ayudar al usuario» y
 * convertiría el formulario en un oráculo de qué direcciones existen.
 */
export class InvalidCredentialsError extends AppError {
  readonly kind = 'unauthenticated';
  readonly code = 'INVALID_CREDENTIALS';

  constructor(options?: { cause?: unknown }) {
    super(
      'No hemos podido continuar con los datos aportados. Si crees que deberías tener acceso, ' +
        'pide un código nuevo a tu administrador.',
      options,
    );
  }
}

export class ForbiddenError extends AppError {
  readonly kind = 'forbidden';
  readonly code = 'FORBIDDEN';

  constructor(message = 'No tienes permiso para hacer esto.', options?: { cause?: unknown }) {
    super(message, options);
  }
}

export class InvalidInputError extends AppError {
  readonly kind = 'invalid_input';
  readonly code = 'INVALID_INPUT';
  readonly details: readonly ErrorDetail[];

  constructor(
    details: readonly ErrorDetail[],
    message = 'Revisa los datos enviados.',
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.details = details;
  }
}

export class ConflictError extends AppError {
  readonly kind = 'conflict';
  readonly code = 'CONFLICT';

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

export class RateLimitedError extends AppError {
  readonly kind = 'rate_limited';
  readonly code = 'RATE_LIMITED';
  readonly retryAfterMs: number;

  constructor(retryAfterMs: number, options?: { cause?: unknown }) {
    super('Has hecho demasiados intentos. Prueba de nuevo más tarde.', options);
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Un servicio del que dependemos no responde. El nombre del servicio es para la traza; el mensaje
 * que se envía no describe qué falló por dentro.
 */
export class ExternalServiceError extends AppError {
  readonly kind = 'unavailable';
  readonly code = 'SERVICE_UNAVAILABLE';
  readonly service: string;

  constructor(service: string, options?: { cause?: unknown }) {
    super(
      'El servicio no está disponible ahora mismo. Inténtalo de nuevo en unos minutos.',
      options,
    );
    this.service = service;
  }
}
