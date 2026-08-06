import { config } from '../../config/index.js';

import { createLogger } from './logger.js';

/**
 * Registro de actividad de la aplicación. Sustituye a `console`, que está prohibido por regla de
 * ESLint: las trazas tienen nivel y formato, y se filtran desde la configuración.
 */
export const logger = createLogger(config.logging);

export { createLogger, type Logger } from './logger.js';
