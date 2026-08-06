import { emailSchema } from '@app/contracts';
import { z } from 'zod';

/**
 * Validación de la entrada de cada operación de administración de accesos. Es lo que separa lo que
 * llega por la red de lo que recibe el servicio: a partir de aquí, los datos tienen la forma
 * declarada.
 */

export const authorizeBodySchema = z.object({
  email: emailSchema,
});

export type AuthorizeBody = z.infer<typeof authorizeBodySchema>;

/** Las operaciones sobre una autorización existente van por su identificador, no por el correo. */
export const grantParamsSchema = z.object({
  id: z.uuid({ error: 'no es un identificador válido' }),
});

export type GrantParams = z.infer<typeof grantParamsSchema>;
