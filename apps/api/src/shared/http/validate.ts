import { type z } from 'zod';

import { InvalidInputError, type ErrorDetail } from '../errors/index.js';

/**
 * Valida en el borde y traduce el fallo al error de la aplicación, con un detalle por campo.
 *
 * Toda entrada externa pasa por aquí antes de llegar a un servicio: los servicios reciben datos ya
 * con la forma que esperan y no tienen que desconfiar de cada campo.
 */
export function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new InvalidInputError(toDetails(result.error));
  }

  return result.data;
}

function toDetails(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}
