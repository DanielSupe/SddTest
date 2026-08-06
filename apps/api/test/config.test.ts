import { generateKeyPairSync } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { ConfigurationError } from '../src/config/errors.js';
import { loadConfig, type EnvironmentRecord } from '../src/config/load.js';

/**
 * La validación de la credencial llega hasta `createPrivateKey`, así que una clave inventada no
 * serviría. Se genera una al vuelo: así la prueba es fiel y no entra material criptográfico al
 * repositorio.
 */
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

const SERVICE_ACCOUNT_KEY = JSON.stringify({
  client_email: 'cuenta@proyecto.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
});

const PEPPER = 'pepper-de-pruebas-no-usar-en-ningun-entorno-real';

/** Solo las variables sin valor por defecto. El resto lo aportan los valores de desarrollo. */
function validEnv(overrides: Record<string, string | undefined> = {}): EnvironmentRecord {
  return {
    DATABASE_URL: 'postgresql://app:clave-de-pruebas@localhost:5432/app_dev',
    AUTH_TOKEN_PEPPER: PEPPER,
    ACCESS_ADMIN_EMAILS: 'admin@ejemplo.com',
    CALENDAR_ID: 'calendario@group.calendar.google.com',
    CALENDAR_SERVICE_ACCOUNT_KEY: SERVICE_ACCOUNT_KEY,
    ...overrides,
  };
}

function expectRejection(env: EnvironmentRecord): ConfigurationError {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return error;
    }
    throw error;
  }
  throw new Error('se esperaba que la configuración fuera rechazada');
}

function variablesOf(error: ConfigurationError): string[] {
  return error.issues.map((issue) => issue.variable);
}

describe('configuración inválida', () => {
  it('nombra la variable obligatoria que falta y explica que lo es', () => {
    const error = expectRejection(validEnv({ DATABASE_URL: undefined }));

    expect(variablesOf(error)).toContain('DATABASE_URL');
    expect(error.message).toContain('DATABASE_URL');
    expect(error.message).toContain('obligatoria');
  });

  it('informa de todas las variables inválidas en una sola pasada', () => {
    const error = expectRejection(
      validEnv({
        DATABASE_URL: undefined,
        HTTP_PORT: 'tres-mil',
        ACCESS_ADMIN_EMAILS: 'esto-no-es-un-correo',
      }),
    );

    expect(variablesOf(error)).toEqual(
      expect.arrayContaining(['ACCESS_ADMIN_EMAILS', 'DATABASE_URL', 'HTTP_PORT']),
    );
  });

  it('indica el tipo esperado cuando un número recibe texto', () => {
    const error = expectRejection(validEnv({ HTTP_PORT: 'tres-mil' }));

    expect(error.issues).toContainEqual({
      variable: 'HTTP_PORT',
      message: 'debe ser un número entero',
    });
  });

  it('rechaza un secreto demasiado corto sin reproducir su valor', () => {
    const pepperCorto = 'demasiado-corto';
    const error = expectRejection(validEnv({ AUTH_TOKEN_PEPPER: pepperCorto }));

    expect(variablesOf(error)).toContain('AUTH_TOKEN_PEPPER');
    expect(error.message).toContain('32 caracteres');
    expect(error.message).not.toContain(pepperCorto);
  });

  it('rechaza una credencial de calendario que no es JSON ni base64, sin reproducirla', () => {
    const credencial = 'esto-no-es-una-credencial-de-cuenta-de-servicio';
    const error = expectRejection(validEnv({ CALENDAR_SERVICE_ACCOUNT_KEY: credencial }));

    expect(variablesOf(error)).toContain('CALENDAR_SERVICE_ACCOUNT_KEY');
    expect(error.message).toContain('ilegible');
    expect(error.message).not.toContain(credencial);
  });

  it('rechaza una credencial cuyo JSON es válido pero su clave privada no se puede cargar', () => {
    const credencial = JSON.stringify({
      client_email: 'cuenta@proyecto.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nno-es-una-clave\n-----END PRIVATE KEY-----\n',
    });
    const error = expectRejection(validEnv({ CALENDAR_SERVICE_ACCOUNT_KEY: credencial }));

    expect(error.message).toContain('ilegible');
    expect(error.message).toContain('private_key');
    expect(error.message).not.toContain('no-es-una-clave');
  });

  it('exige al menos un correo de administrador', () => {
    const ausente = expectRejection(validEnv({ ACCESS_ADMIN_EMAILS: undefined }));
    const vacio = expectRejection(validEnv({ ACCESS_ADMIN_EMAILS: '   ' }));

    expect(variablesOf(ausente)).toContain('ACCESS_ADMIN_EMAILS');
    expect(variablesOf(vacio)).toContain('ACCESS_ADMIN_EMAILS');
  });

  it('exige canal cifrado cuando la cookie viaja entre sitios', () => {
    const error = expectRejection(
      validEnv({ AUTH_SESSION_COOKIE_SAME_SITE: 'none', AUTH_SESSION_COOKIE_SECURE: 'false' }),
    );

    expect(variablesOf(error)).toContain('AUTH_SESSION_COOKIE_SECURE');
  });
});

describe('configuración válida', () => {
  it('agrupa los valores por dominio y aplica los de desarrollo que no se declaran', () => {
    const config = loadConfig(validEnv());

    expect(config.app.name).toBe('sdd-calendar-chat-api');
    expect(config.http.port).toBe(3000);
    expect(config.http.allowedOrigins).toEqual(['http://localhost:5173']);
    expect(config.db.url).toContain('postgresql://');
    expect(config.auth.tokenPepper).toBe(PEPPER);
    expect(config.auth.password.argon.iterations).toBe(2);
    expect(config.auth.session.cookie.domain).toBeNull();
    expect(config.calendar.serviceAccount.clientEmail).toBe(
      'cuenta@proyecto.iam.gserviceaccount.com',
    );
    expect(config.features.enabledToolPacks).toEqual([]);
  });

  it('no admite una longitud mínima de contraseña por debajo del suelo del producto', () => {
    const error = expectRejection(validEnv({ AUTH_PASSWORD_MIN_LENGTH: '6' }));

    expect(variablesOf(error)).toContain('AUTH_PASSWORD_MIN_LENGTH');
    expect(loadConfig(validEnv({ AUTH_PASSWORD_MIN_LENGTH: '7' })).auth.password.minLength).toBe(7);
  });

  it('convierte las duraciones a milisegundos', () => {
    const config = loadConfig(validEnv({ AUTH_SESSION_TTL_HOURS: '2' }));

    expect(config.auth.session.ttlMs).toBe(7_200_000);
    expect(config.auth.rateLimit.windowMs).toBe(900_000);
  });

  it('normaliza y deduplica los correos de administrador y los orígenes permitidos', () => {
    const config = loadConfig(
      validEnv({
        ACCESS_ADMIN_EMAILS: ' Admin@Ejemplo.com , admin@ejemplo.com ',
        HTTP_CORS_ALLOWED_ORIGINS: 'https://app.ejemplo.com/,https://app.ejemplo.com',
      }),
    );

    expect(config.access.adminEmails).toEqual(['admin@ejemplo.com']);
    expect(config.http.allowedOrigins).toEqual(['https://app.ejemplo.com']);
  });

  it('trata una variable vacía como no declarada y usa su valor por defecto', () => {
    const config = loadConfig(validEnv({ HTTP_PORT: '' }));

    expect(config.http.port).toBe(3000);
  });

  it('admite la credencial del calendario codificada en base64', () => {
    const config = loadConfig(
      validEnv({
        CALENDAR_SERVICE_ACCOUNT_KEY: Buffer.from(SERVICE_ACCOUNT_KEY, 'utf8').toString('base64'),
      }),
    );

    expect(config.calendar.serviceAccount.privateKey).toContain('BEGIN PRIVATE KEY');
  });

  it('devuelve un objeto que no se puede modificar en caliente', () => {
    const config = loadConfig(validEnv());

    expect(() => {
      (config.http as { port: number }).port = 9999;
    }).toThrow(TypeError);
    expect(Object.isFrozen(config.auth.session.cookie)).toBe(true);
    expect(Object.isFrozen(config.access.adminEmails)).toBe(true);
  });
});
