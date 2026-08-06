import { type PublicUser } from '../users/users.types.js';

import { type IssuedSession } from './sessions.service.js';

/** Lo que produce un registro o un acceso correctos: quién es, y la sesión recién emitida. */
export interface AuthenticatedSession {
  readonly user: PublicUser;
  readonly session: IssuedSession;
}

export interface RegisterInput {
  readonly email: string;
  /** Solo puede faltar si la dirección está declarada como administradora en la configuración. */
  readonly code?: string | undefined;
  readonly password: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface ResetPasswordInput {
  readonly email: string;
  readonly code: string;
  readonly newPassword: string;
}

export interface ChangePasswordInput {
  readonly userId: string;
  /** La sesión desde la que se pide el cambio: es la única que sobrevive. */
  readonly sessionId: string;
  readonly currentPassword: string;
  readonly newPassword: string;
}
