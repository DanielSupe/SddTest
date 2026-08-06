import { type IncomingMessage, type ServerResponse } from 'node:http';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import { config } from './config/index.js';
import { accessRoutes } from './modules/access/access.routes.js';
import { requireAdmin, requireSession } from './modules/auth/auth.middleware.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { errorHandler, notFoundHandler, verifyOrigin } from './shared/http/index.js';
import { logger } from './shared/logger/index.js';

/**
 * Composición de la aplicación HTTP: qué atraviesa cada petición y en qué orden.
 *
 * El orden no es casual. Las cabeceras de seguridad y el control de origen van antes que
 * cualquier ruta; el manejador de errores, después de todas, porque solo puede atrapar lo que
 * ocurre por detrás de él.
 *
 * Es una función y no un módulo con efectos: las pruebas construyen su propia instancia sin
 * necesidad de levantar un servidor.
 */
export function createApp(): Express {
  const app = express();

  // Detrás de un proxy inverso, la dirección de quien llama viene en una cabecera. De esto depende
  // que el límite por origen cuente a quien corresponde y no al proxy.
  app.set('trust proxy', config.http.trustProxy);

  app.use(helmet());

  // Los orígenes salen de la configuración, y las credenciales van habilitadas porque la sesión
  // viaja en una cookie: sin esto el navegador no la enviaría entre dominios distintos.
  app.use(
    cors({
      origin: [...config.http.allowedOrigins],
      credentials: true,
    }),
  );

  app.use(express.json({ limit: config.http.bodyLimitBytes }));
  app.use(cookieParser());

  /**
   * De cada petición se registra lo que sirve para seguirle la pista: qué se pidió y cómo acabó.
   *
   * Por defecto se vuelca la petición entera, cabeceras incluidas. Eso son varias líneas por cada
   * llamada, y el efecto en desarrollo es que las trazas que sí dicen algo quedan sepultadas.
   */
  app.use(
    pinoHttp({
      logger,
      serializers: {
        req: (request: IncomingMessage) => ({ method: request.method, url: request.url }),
        res: (response: ServerResponse) => ({ status: response.statusCode }),
      },
    }),
  );

  app.use(verifyOrigin);

  app.use('/health', healthRoutes);
  app.use('/auth', authRoutes);

  // La guardia de administración se aplica aquí, sobre el conjunto: si viviera dentro de cada
  // ruta, añadir una nueva sin protegerla sería cuestión de olvidarse una línea.
  app.use('/admin/access', requireSession, requireAdmin, accessRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
