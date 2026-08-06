import { type RequestHandler } from 'express';

import { config } from '../../config/index.js';
import { ForbiddenError } from '../errors/index.js';

/**
 * Comprueba el origen de las peticiones que modifican estado.
 *
 * Es la defensa contra que otro sitio haga que tu navegador ejecute operaciones en tu nombre
 * aprovechando la cookie. Con la API y el frontend en dominios distintos hace falta
 * `SameSite=None`, y ahí el navegador ya no protege por sí solo: esta comprobación sí.
 *
 * Si la cabecera no viene, se deja pasar. No es un descuido: los navegadores la envían siempre en
 * peticiones entre sitios, así que su ausencia significa que quien llama no es un navegador —una
 * herramienta de línea de órdenes, otro servicio—, y esos no arrastran la cookie de nadie.
 */

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const verifyOrigin: RequestHandler = (request, _response, next) => {
  if (!STATE_CHANGING_METHODS.has(request.method)) {
    next();
    return;
  }

  const origin = request.get('origin');

  if (origin !== undefined && !config.http.allowedOrigins.includes(origin)) {
    throw new ForbiddenError('El origen de la petición no está autorizado.');
  }

  next();
};
