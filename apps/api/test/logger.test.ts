import { describe, expect, it } from 'vitest';

import { createLogger } from '../src/shared/logger/logger.js';
import { type LogLevel } from '../src/config/types.js';

/** Recoge las líneas que el registro emite, en lugar de mandarlas a la salida estándar. */
function collector(): { lines: string[]; write(chunk: string): void } {
  const lines: string[] = [];
  return {
    lines,
    write(chunk: string) {
      lines.push(chunk);
    },
  };
}

function entries(level: LogLevel, emit: (logger: ReturnType<typeof createLogger>) => void) {
  const destination = collector();
  emit(createLogger({ level, pretty: false }, destination));
  return destination.lines.map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe('registro de actividad', () => {
  it('filtra por el nivel que dice la configuración', () => {
    const registradas = entries('info', (logger) => {
      logger.debug('no debería salir');
      logger.info('sí debería salir');
      logger.error('también');
    });

    expect(registradas).toHaveLength(2);
    expect(registradas.map((entry) => entry['msg'])).toEqual(['sí debería salir', 'también']);
  });

  it('deja pasar las trazas de depuración cuando se baja el nivel', () => {
    const registradas = entries('debug', (logger) => {
      logger.debug('detalle');
    });

    expect(registradas).toHaveLength(1);
  });

  it('oculta contraseñas y secretos aunque se registre el objeto entero', () => {
    const [entry] = entries('info', (logger) => {
      logger.info(
        {
          user: { email: 'persona@ejemplo.com', passwordHash: '$argon2id$v=19$...' },
          registrationCode: 'CODIGO-DE-REGISTRO',
          tokenPepper: 'secreto-de-servidor',
        },
        'intento de acceso',
      );
    });

    const user = entry?.['user'] as Record<string, unknown>;
    expect(user['passwordHash']).toBe('[oculto]');
    expect(user['email']).toBe('persona@ejemplo.com');
    expect(entry?.['registrationCode']).toBe('[oculto]');
    expect(entry?.['tokenPepper']).toBe('[oculto]');
  });

  it('deja pasar el código estable de los errores, que no es un secreto', () => {
    const [entry] = entries('info', (logger) => {
      logger.error({ code: 'INVALID_CREDENTIALS' }, 'acceso rechazado');
    });

    expect(entry?.['code']).toBe('INVALID_CREDENTIALS');
  });

  it('oculta la autorización y las cookies de una petición', () => {
    const [entry] = entries('info', (logger) => {
      logger.info(
        { req: { headers: { authorization: 'Bearer abc123', cookie: 'sid=xyz', host: 'api' } } },
        'petición',
      );
    });

    const headers = (entry?.['req'] as Record<string, unknown>)['headers'] as Record<
      string,
      unknown
    >;
    expect(headers['authorization']).toBe('[oculto]');
    expect(headers['cookie']).toBe('[oculto]');
    expect(headers['host']).toBe('api');
  });
});
