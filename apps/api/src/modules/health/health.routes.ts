import { Router } from 'express';

import { healthController } from './health.controller.js';

/** Pública y sin sesión: quien sondea el estado de una instancia no tiene credenciales. */
export const healthRoutes = Router();

healthRoutes.get('/', healthController.report);
