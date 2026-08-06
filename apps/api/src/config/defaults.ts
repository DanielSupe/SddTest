/**
 * Valores por defecto: los de desarrollo, y siempre los seguros. Se expresan como texto porque es
 * la forma en que llegarían del entorno, de modo que el esquema es el único que interpreta y
 * convierte.
 *
 * Cinco claves no aparecen aquí a propósito —`DATABASE_URL`, `AUTH_TOKEN_PEPPER`,
 * `ACCESS_ADMIN_EMAILS`, `CALENDAR_ID` y `CALENDAR_SERVICE_ACCOUNT_KEY`—: son secretos o
 * decisiones de operación, y un valor por defecto solo serviría para que la aplicación arrancase
 * con una configuración que nadie eligió.
 */
export const ENV_DEFAULTS: Readonly<Record<string, string>> = Object.freeze({
  // Aplicación
  APP_NAME: 'sdd-calendar-chat-api',
  NODE_ENV: 'development',
  APP_SHUTDOWN_TIMEOUT_MS: '10000',

  // Servidor HTTP
  HTTP_HOST: '127.0.0.1',
  HTTP_PORT: '3000',
  HTTP_CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
  HTTP_TRUST_PROXY: 'false',
  HTTP_BODY_LIMIT_BYTES: '102400',
  HTTP_RATE_LIMIT_WINDOW_MINUTES: '15',
  HTTP_RATE_LIMIT_MAX_REQUESTS: '60',

  // Base de datos
  DB_HEALTHCHECK_TIMEOUT_MS: '2000',

  // Contraseñas. Los parámetros de coste son los recomendados por OWASP para Argon2id.
  AUTH_PASSWORD_MIN_LENGTH: '7',
  AUTH_PASSWORD_ARGON_MEMORY_KIB: '19456',
  AUTH_PASSWORD_ARGON_ITERATIONS: '2',
  AUTH_PASSWORD_ARGON_PARALLELISM: '1',

  // Sesión. En local, `secure: false` y `sameSite: lax` bastan: puertos distintos sobre localhost
  // se consideran el mismo sitio.
  AUTH_SESSION_TTL_HOURS: '720',
  AUTH_SESSION_COOKIE_NAME: 'sid',
  AUTH_SESSION_COOKIE_DOMAIN: '',
  AUTH_SESSION_COOKIE_PATH: '/',
  AUTH_SESSION_COOKIE_SAME_SITE: 'lax',
  AUTH_SESSION_COOKIE_SECURE: 'false',

  // Códigos de registro
  AUTH_REGISTRATION_CODE_TTL_HOURS: '48',
  AUTH_REGISTRATION_CODE_BYTES: '24',

  // Límite de intentos fallidos
  AUTH_RATE_LIMIT_MAX_ATTEMPTS: '5',
  AUTH_RATE_LIMIT_WINDOW_MINUTES: '15',
  AUTH_RATE_LIMIT_BLOCK_MINUTES: '15',

  // Calendario
  CALENDAR_TIME_ZONE: 'UTC',
  CALENDAR_REQUEST_TIMEOUT_MS: '10000',
  CALENDAR_STATUS_CACHE_MS: '30000',

  // Registro de actividad
  LOG_LEVEL: 'info',
  LOG_PRETTY: 'false',

  // Interruptores de funcionalidad
  FEATURE_ENABLED_TOOL_PACKS: '',
  FEATURE_CALENDAR_STARTUP_CHECK: 'true',
});
