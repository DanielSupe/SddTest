import { rateLimit } from 'express-rate-limit';

import { config } from '../../config/index.js';
import { RateLimitedError } from '../errors/index.js';

/**
 * Límite de peticiones por origen para las rutas donde se adivinan credenciales.
 *
 * Es distinto del límite de intentos fallidos por dirección: aquel protege la contraseña de una
 * persona concreta, este frena a quien bombardea desde una misma máquina probando direcciones
 * distintas, que el otro no vería.
 *
 * Al superarse, se entrega el error de la aplicación al manejador central en lugar de responder
 * por su cuenta: así el cuerpo de la respuesta tiene la misma forma que cualquier otro error.
 */
export const credentialsRateLimiter = rateLimit({
  windowMs: config.http.rateLimit.windowMs,
  limit: config.http.rateLimit.maxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_request, _response, next, options) => {
    next(new RateLimitedError(options.windowMs));
  },
});
