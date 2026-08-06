import { emailSchema } from '@app/contracts';
import { z } from 'zod';

import { parseServiceAccountKey, UnreadableCredentialError } from './calendar-credential.js';
import {
  ENVIRONMENTS,
  LOG_LEVELS,
  MIN_TOKEN_PEPPER_LENGTH,
  POSTGRES_PROTOCOLS,
  SAME_SITE_POLICIES,
} from './constants.js';

const REQUIRED = 'es obligatoria y no está definida';

/**
 * Una variable de entorno siempre llega como texto. `z.coerce` la convierte y el mensaje explica
 * qué se esperaba, sin repetir lo que se recibió.
 */
function integerVariable(options: { min?: number; max?: number } = {}): z.ZodType<number> {
  let schema = z.coerce
    .number({ error: 'debe ser un número entero' })
    .int({ error: 'debe ser un número entero' });

  if (options.min !== undefined) {
    schema = schema.min(options.min, { error: `debe ser como mínimo ${options.min}` });
  }
  if (options.max !== undefined) {
    schema = schema.max(options.max, { error: `debe ser como máximo ${options.max}` });
  }

  return schema;
}

/**
 * Solo `true` y `false`. Aceptar además `1`, `yes` u `on` haría que un valor mal escrito se
 * interpretara en silencio como falso, que es justo lo contrario de fallar pronto.
 */
function booleanVariable(): z.ZodType<boolean> {
  return z
    .enum(['true', 'false'], { error: 'debe ser `true` o `false`' })
    .transform((value) => value === 'true');
}

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

/** Lista de orígenes permitidos, normalizados para poder compararlos con la cabecera `Origin`. */
const allowedOriginsVariable = z.string({ error: REQUIRED }).transform((value, ctx) => {
  const items = splitList(value);

  if (items.length === 0) {
    ctx.addIssue({ code: 'custom', message: 'debe declarar al menos un origen' });
    return z.NEVER;
  }

  const origins: string[] = [];
  for (const item of items) {
    try {
      origins.push(new URL(item).origin);
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: `«${item}» no es un origen válido; se espera algo como https://app.ejemplo.com`,
      });
      return z.NEVER;
    }
  }

  return unique(origins);
});

/**
 * Correos que arrancan con rol de administrador. Se normalizan igual que en el resto del sistema:
 * sin la normalización, la misma persona podría no coincidir con su propia cuenta.
 */
const adminEmailsVariable = z.string({ error: REQUIRED }).transform((value, ctx) => {
  const items = splitList(value);

  if (items.length === 0) {
    ctx.addIssue({
      code: 'custom',
      message: 'debe declarar al menos un correo: sin él nadie podría autorizar a nadie',
    });
    return z.NEVER;
  }

  const emails: string[] = [];
  for (const item of items) {
    const parsed = emailSchema.safeParse(item);
    if (!parsed.success) {
      ctx.addIssue({ code: 'custom', message: `«${item}» no es una dirección de correo válida` });
      return z.NEVER;
    }
    emails.push(parsed.data);
  }

  return unique(emails);
});

/** La URL es secreta: lleva la contraseña de la base de datos, así que nunca se reproduce. */
const databaseUrlVariable = z.string({ error: REQUIRED }).superRefine((value, ctx) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    ctx.addIssue({
      code: 'custom',
      message:
        'debe ser una URL de conexión, con la forma postgresql://usuario:clave@host:puerto/base',
    });
    return;
  }

  if (!POSTGRES_PROTOCOLS.includes(url.protocol as (typeof POSTGRES_PROTOCOLS)[number])) {
    ctx.addIssue({ code: 'custom', message: 'debe usar el esquema postgresql://' });
  }
});

const timeZoneVariable = z.string({ error: REQUIRED }).superRefine((value, ctx) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
  } catch {
    ctx.addIssue({
      code: 'custom',
      message: `«${value}» no es una zona horaria de la base IANA, como Europe/Madrid`,
    });
  }
});

const serviceAccountVariable = z.string({ error: REQUIRED }).transform((raw, ctx) => {
  try {
    return parseServiceAccountKey(raw);
  } catch (error) {
    if (!(error instanceof UnreadableCredentialError)) {
      throw error;
    }
    ctx.addIssue({ code: 'custom', message: `la credencial es ilegible: ${error.message}` });
    return z.NEVER;
  }
});

/** Un dominio sin declarar significa «el del propio servidor», no una cadena vacía. */
const cookieDomainVariable = z
  .string({ error: REQUIRED })
  .transform((value) => (value.trim().length === 0 ? null : value.trim()));

/**
 * Una entrada por variable de entorno reconocida. El nombre de la clave es el nombre de la
 * variable, de modo que el informe de errores puede nombrarla sin traducciones intermedias.
 */
const envShape = {
  APP_NAME: z.string({ error: REQUIRED }).min(1, { error: 'no puede estar vacía' }),
  NODE_ENV: z.enum(ENVIRONMENTS, {
    error: `debe ser uno de: ${ENVIRONMENTS.join(', ')}`,
  }),
  APP_SHUTDOWN_TIMEOUT_MS: integerVariable({ min: 0 }),

  HTTP_HOST: z.string({ error: REQUIRED }).min(1, { error: 'no puede estar vacía' }),
  HTTP_PORT: integerVariable({ min: 1, max: 65535 }),
  HTTP_CORS_ALLOWED_ORIGINS: allowedOriginsVariable,
  HTTP_TRUST_PROXY: booleanVariable(),
  HTTP_BODY_LIMIT_BYTES: integerVariable({ min: 1 }),
  HTTP_RATE_LIMIT_WINDOW_MINUTES: integerVariable({ min: 1 }),
  HTTP_RATE_LIMIT_MAX_REQUESTS: integerVariable({ min: 1 }),

  DATABASE_URL: databaseUrlVariable,
  DB_HEALTHCHECK_TIMEOUT_MS: integerVariable({ min: 1 }),

  AUTH_TOKEN_PEPPER: z.string({ error: REQUIRED }).min(MIN_TOKEN_PEPPER_LENGTH, {
    error: `debe tener al menos ${MIN_TOKEN_PEPPER_LENGTH} caracteres`,
  }),

  // 7 es el suelo del producto: la configuración puede endurecerlo, nunca rebajarlo.
  AUTH_PASSWORD_MIN_LENGTH: integerVariable({ min: 7 }),
  AUTH_PASSWORD_ARGON_MEMORY_KIB: integerVariable({ min: 8 }),
  AUTH_PASSWORD_ARGON_ITERATIONS: integerVariable({ min: 1 }),
  AUTH_PASSWORD_ARGON_PARALLELISM: integerVariable({ min: 1 }),

  AUTH_SESSION_TTL_HOURS: integerVariable({ min: 1 }),
  AUTH_SESSION_COOKIE_NAME: z.string({ error: REQUIRED }).min(1, { error: 'no puede estar vacía' }),
  AUTH_SESSION_COOKIE_DOMAIN: cookieDomainVariable,
  AUTH_SESSION_COOKIE_PATH: z.string({ error: REQUIRED }).startsWith('/', {
    error: 'debe empezar por /',
  }),
  AUTH_SESSION_COOKIE_SAME_SITE: z.enum(SAME_SITE_POLICIES, {
    error: `debe ser uno de: ${SAME_SITE_POLICIES.join(', ')}`,
  }),
  AUTH_SESSION_COOKIE_SECURE: booleanVariable(),

  AUTH_REGISTRATION_CODE_TTL_HOURS: integerVariable({ min: 1 }),
  AUTH_REGISTRATION_CODE_BYTES: integerVariable({ min: 16 }),

  AUTH_RATE_LIMIT_MAX_ATTEMPTS: integerVariable({ min: 1 }),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: integerVariable({ min: 1 }),
  AUTH_RATE_LIMIT_BLOCK_MINUTES: integerVariable({ min: 1 }),

  ACCESS_ADMIN_EMAILS: adminEmailsVariable,

  CALENDAR_ID: z.string({ error: REQUIRED }).min(1, { error: 'no puede estar vacía' }),
  CALENDAR_SERVICE_ACCOUNT_KEY: serviceAccountVariable,
  CALENDAR_TIME_ZONE: timeZoneVariable,
  CALENDAR_REQUEST_TIMEOUT_MS: integerVariable({ min: 1 }),
  CALENDAR_STATUS_CACHE_MS: integerVariable({ min: 0 }),

  LOG_LEVEL: z.enum(LOG_LEVELS, { error: `debe ser uno de: ${LOG_LEVELS.join(', ')}` }),
  LOG_PRETTY: booleanVariable(),

  FEATURE_ENABLED_TOOL_PACKS: z.string({ error: REQUIRED }).transform(splitList),
  FEATURE_CALENDAR_STARTUP_CHECK: booleanVariable(),
} as const;

export const envSchema = z.object(envShape).superRefine((env, ctx) => {
  // Un navegador descarta una cookie entre sitios que no viaje por canal cifrado, así que esta
  // combinación deja la sesión inservible en producción sin dar ninguna señal.
  if (env.AUTH_SESSION_COOKIE_SAME_SITE === 'none' && !env.AUTH_SESSION_COOKIE_SECURE) {
    ctx.addIssue({
      code: 'custom',
      path: ['AUTH_SESSION_COOKIE_SECURE'],
      message:
        'debe ser `true` cuando AUTH_SESSION_COOKIE_SAME_SITE es `none`: el navegador descarta ' +
        'una cookie entre sitios sin canal cifrado',
    });
  }
});

export type ParsedEnv = z.infer<typeof envSchema>;

/** Nombres de todas las variables reconocidas. La plantilla de entorno se compara con esta lista. */
export const ENV_VARIABLE_NAMES: readonly string[] = Object.freeze(Object.keys(envShape));
