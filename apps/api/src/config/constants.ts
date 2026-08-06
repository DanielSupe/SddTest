/**
 * Valores que la configuración admite y que no dependen del entorno: son parte del vocabulario de
 * la aplicación, así que viven en el código como constantes nombradas.
 */

export const ENVIRONMENTS = ['development', 'test', 'production'] as const;

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const;

export const SAME_SITE_POLICIES = ['lax', 'strict', 'none'] as const;

/**
 * Longitud mínima del secreto de servidor con el que se calculan los resúmenes de sesiones y de
 * códigos de registro. 32 caracteres es el suelo por debajo del cual el secreto deja de aportar
 * margen frente a un ataque por fuerza bruta sobre el almacén filtrado.
 */
export const MIN_TOKEN_PEPPER_LENGTH = 32;

/** Esquemas de conexión que Postgres reconoce. */
export const POSTGRES_PROTOCOLS = ['postgres:', 'postgresql:'] as const;

/**
 * Las duraciones se declaran en la unidad más cómoda de escribir en un archivo de entorno —horas,
 * minutos— y se exponen en milisegundos, que es lo que consumen los temporizadores y las cookies.
 * La conversión ocurre una sola vez, aquí.
 */
export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 3_600_000;
