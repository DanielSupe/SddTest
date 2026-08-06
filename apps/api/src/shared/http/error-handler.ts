import { type ApiErrorBody } from '@app/contracts';
import { type ErrorRequestHandler, type RequestHandler } from 'express';

import {
  InvalidInputError,
  isAppError,
  NotFoundError,
  RateLimitedError,
  type ErrorKind,
} from '../errors/index.js';
import { logger } from '../logger/index.js';

/**
 * Único sitio donde un error se convierte en respuesta.
 *
 * La traducción vive aquí y no en los servicios: así ningún servicio conoce códigos de estado, y
 * cambiar cómo se responde a una categoría es tocar una tabla en lugar de rastrear `res.status`
 * por todo el proyecto.
 */

const STATUS_BY_KIND: Record<ErrorKind, number> = {
  invalid_input: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  unavailable: 503,
};

const INTERNAL_ERROR = 500;
const CLIENT_ERROR_CEILING = 500;
const MS_PER_SECOND = 1000;

/** Lo único que se dice de un fallo no previsto. El detalle va a la traza, no a la respuesta. */
const INTERNAL_ERROR_BODY: ApiErrorBody = {
  error: {
    code: 'INTERNAL_ERROR',
    message: 'Algo ha ido mal por nuestra parte. Inténtalo de nuevo en unos minutos.',
  },
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (!isAppError(error)) {
    // Un error que no habíamos previsto: se registra entero, con su traza, y se responde en
    // genérico. Lo que no se controla no se cuenta.
    logger.error({ err: error }, 'error no controlado');
    response.status(INTERNAL_ERROR).json(INTERNAL_ERROR_BODY);
    return;
  }

  const status = STATUS_BY_KIND[error.kind];

  // Los fallos del cliente son ruido a nivel de aviso; los nuestros, no.
  logger[status < CLIENT_ERROR_CEILING ? 'info' : 'error'](
    { code: error.code, kind: error.kind, err: error.cause },
    error.message,
  );

  if (error instanceof RateLimitedError) {
    response.setHeader('Retry-After', Math.ceil(error.retryAfterMs / MS_PER_SECOND));
  }

  const body: ApiErrorBody = {
    error: {
      code: error.code,
      message: error.message,
      // Los detalles acompañan solo a los fallos de validación: son los únicos donde decir qué
      // campo falla no revela nada del estado interno.
      ...(error instanceof InvalidInputError ? { details: [...error.details] } : {}),
    },
  };

  response.status(status).json(body);
};

/** Una ruta que no existe se responde como cualquier otra cosa que no existe. */
export const notFoundHandler: RequestHandler = () => {
  throw new NotFoundError('esa ruta');
};
