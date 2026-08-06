import { type Request, type Response } from 'express';

import { healthService } from './health.service.js';

const OK = 200;
const SERVICE_UNAVAILABLE = 503;

/**
 * El estado también viaja en el código de respuesta, para que una plataforma de despliegue pueda
 * decidir sin leer el cuerpo.
 *
 * `degraded` responde 200 a propósito: si el calendario falla, la aplicación sigue atendiendo
 * accesos y administración, y sacar la instancia de rotación por eso empeoraría las cosas. Solo un
 * fallo de la base de datos la deja sin nada que ofrecer.
 */
export const healthController = {
  report: async (_request: Request, response: Response): Promise<void> => {
    const report = await healthService.report();

    response.status(report.status === 'down' ? SERVICE_UNAVAILABLE : OK).json(report);
  },
};
