import { type Role } from '@app/contracts';
import { type Request } from 'express';

import { UnauthenticatedError } from '../errors/index.js';

/**
 * Quién está haciendo la petición, una vez resuelta la sesión.
 *
 * Se declara aquí y no en el módulo `auth` por la dirección de las dependencias: varios módulos
 * necesitan este tipo, y `shared/` no puede depender de ninguno de ellos. La forma pública de una
 * persona lo cumple sin necesidad de conversión.
 */
export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- así es como Express admite ampliar su petición
  namespace Express {
    interface Request {
      authenticatedUser?: AuthenticatedUser;
      /** La sesión concreta desde la que llega la petición, no solo quién es. */
      sessionId?: string;
    }
  }
}

/**
 * Devuelve quién pide, o falla si no hay sesión resuelta.
 *
 * El fallo no es solo defensivo: si alguien monta una ruta olvidando el intermediario de sesión,
 * el resultado es un rechazo por falta de autenticación en lugar de un `undefined` que se cuela
 * hasta la lógica de negocio.
 */
export function requireUser(request: Request): AuthenticatedUser {
  const user = request.authenticatedUser;

  if (user === undefined) {
    throw new UnauthenticatedError();
  }

  return user;
}
