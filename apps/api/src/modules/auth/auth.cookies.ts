import { type CookieOptions, type Response } from 'express';

import { config } from '../../config/index.js';

/**
 * La cookie de sesión.
 *
 * Ámbito, restricción entre sitios y exigencia de canal cifrado salen de la configuración: son lo
 * que cambia entre desarrollo y despliegue, y cambiarlos no debe requerir tocar código.
 *
 * `httpOnly` no sale de la configuración a propósito. No es una diferencia entre entornos sino un
 * requisito permanente —la cookie tiene que ser inaccesible desde JavaScript—, y ponerlo en una
 * variable solo serviría para que alguien pudiera desactivarlo por error.
 */
const SESSION_COOKIE = config.auth.session.cookie;

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: SESSION_COOKIE.sameSite,
    secure: SESSION_COOKIE.secure,
    path: SESSION_COOKIE.path,
    ...(SESSION_COOKIE.domain === null ? {} : { domain: SESSION_COOKIE.domain }),
  };
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE.name;

export function setSessionCookie(response: Response, token: string, expiresAt: Date): void {
  response.cookie(SESSION_COOKIE_NAME, token, { ...cookieOptions(), expires: expiresAt });
}

/**
 * Al cerrar sesión hay que repetir los mismos atributos: el navegador solo retira una cookie si
 * coinciden con los que tenía.
 */
export function clearSessionCookie(response: Response): void {
  response.clearCookie(SESSION_COOKIE_NAME, cookieOptions());
}
