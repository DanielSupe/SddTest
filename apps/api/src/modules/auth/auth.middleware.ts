import { type RequestHandler } from 'express';

import { ForbiddenError, UnauthenticatedError } from '../../shared/errors/index.js';
import { requireUser } from '../../shared/http/index.js';

import { SESSION_COOKIE_NAME } from './auth.cookies.js';
import { sessionsService } from './sessions.service.js';

const ADMIN_ROLE = 'admin';

/**
 * Resuelve la sesión antes de que la petición llegue a la lógica de negocio: deja en la petición
 * quién es y desde qué sesión, o la rechaza.
 *
 * Una sesión cerrada o caducada es indistinguible de una que nunca existió: en los tres casos, no
 * hay autenticación.
 */
export const requireSession: RequestHandler = async (request, _response, next) => {
  const token = readSessionCookie(request.cookies);

  if (token === null) {
    throw new UnauthenticatedError();
  }

  const resolved = await sessionsService.resolve(token, new Date());

  if (resolved === null) {
    throw new UnauthenticatedError();
  }

  request.authenticatedUser = resolved.user;
  request.sessionId = resolved.id;

  next();
};

/**
 * Exige rol de administrador. Se aplica en la composición de la aplicación, sobre el conjunto de
 * las rutas de administración: que una opción no se ofrezca en la interfaz no es control de
 * acceso, la comprobación tiene que estar aquí.
 */
export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (requireUser(request).role !== ADMIN_ROLE) {
    throw new ForbiddenError('Esta operación requiere permisos de administración.');
  }

  next();
};

/** `request.cookies` lo rellena el analizador de cookies, y llega sin tipar. */
function readSessionCookie(cookies: unknown): string | null {
  if (typeof cookies !== 'object' || cookies === null) {
    return null;
  }

  const value = (cookies as Record<string, unknown>)[SESSION_COOKIE_NAME];

  return typeof value === 'string' && value.length > 0 ? value : null;
}
