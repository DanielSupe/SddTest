import { type Request, type Response } from 'express';

import { UnauthenticatedError } from '../../shared/errors/index.js';
import { requireUser, validate } from '../../shared/http/index.js';
import { usersService } from '../users/users.service.js';

import { clearSessionCookie, setSessionCookie } from './auth.cookies.js';
import {
  changePasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
} from './auth.schemas.js';
import { authService } from './auth.service.js';
import { type AuthenticatedSession } from './auth.types.js';

const CREATED = 201;
const NO_CONTENT = 204;

/**
 * Traduce HTTP. La sesión sale de aquí siempre por la misma puerta —`respondAuthenticated`—, de
 * modo que no puede ocurrir que un camino entregue el valor de la sesión en el cuerpo en lugar de
 * en la cookie.
 */
export const authController = {
  register: async (request: Request, response: Response): Promise<void> => {
    const body = validate(registerBodySchema, request.body);

    respondAuthenticated(response, await authService.register(body), CREATED);
  },

  login: async (request: Request, response: Response): Promise<void> => {
    const body = validate(loginBodySchema, request.body);

    respondAuthenticated(response, await authService.login(body));
  },

  resetPassword: async (request: Request, response: Response): Promise<void> => {
    const body = validate(resetPasswordBodySchema, request.body);
    await authService.resetPassword(body);

    response.status(NO_CONTENT).send();
  },

  changePassword: async (request: Request, response: Response): Promise<void> => {
    const body = validate(changePasswordBodySchema, request.body);
    const user = requireUser(request);
    const sessionId = request.sessionId;

    if (sessionId === undefined) {
      throw new UnauthenticatedError();
    }

    await authService.changePassword({ ...body, userId: user.id, sessionId });

    response.status(NO_CONTENT).send();
  },

  /**
   * El perfil completo, no solo lo que la sesión trae resuelto.
   *
   * Cuesta una consulta más, y la merece: si esta ruta devolviera una forma distinta de la que
   * devuelven el registro y el acceso, quien consuma la API tendría que saberse de memoria cuál
   * de los tres «usuario actual» trae cada campo.
   */
  me: async (request: Request, response: Response): Promise<void> => {
    const user = await usersService.findById(requireUser(request).id);

    if (user === null) {
      // La sesión resolvía a una cuenta que ya no existe.
      throw new UnauthenticatedError();
    }

    response.json({ user });
  },

  logout: async (request: Request, response: Response): Promise<void> => {
    const sessionId = request.sessionId;

    if (sessionId !== undefined) {
      await authService.logout(sessionId);
    }

    clearSessionCookie(response);
    response.status(NO_CONTENT).send();
  },
};

/**
 * El valor de la sesión viaja **solo** en la cookie. En el cuerpo va únicamente quién es: si el
 * valor apareciera también ahí, cualquier código del navegador podría leerlo y la cookie
 * inaccesible desde JavaScript no serviría de nada.
 */
function respondAuthenticated(
  response: Response,
  { user, session }: AuthenticatedSession,
  status = 200,
): void {
  setSessionCookie(response, session.token, session.expiresAt);
  response.status(status).json({ user });
}
