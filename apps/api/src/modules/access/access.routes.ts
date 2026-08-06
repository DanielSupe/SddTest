import { Router } from 'express';

import { accessController } from './access.controller.js';

/**
 * Rutas de administración de accesos. Se montan bajo su prefijo en la composición de la
 * aplicación, que es también donde se les aplica la guardia de rol: aquí no se decide quién
 * puede entrar.
 *
 * Express 5 propaga por sí solo el rechazo de un manejador asíncrono al manejador de errores, así
 * que no hace falta envolver cada uno en un `try`.
 */
export const accessRoutes = Router();

accessRoutes.get('/', accessController.list);
accessRoutes.post('/', accessController.authorize);
accessRoutes.post('/:id/code', accessController.issueCode);
accessRoutes.post('/:id/revoke', accessController.revoke);
