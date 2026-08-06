import { beforeEach, describe, expect, it, vi } from 'vitest';

const CALENDAR_ID = 'calendario-de-pruebas@group.calendar.google.com';
const TIMEOUT_MS = 1000;

/**
 * `calendar.client.ts` es la única pieza que habla con Google, y aquí se sustituye entera. Todo lo
 * que queda por probar —la traducción de errores— corre sin red ni credenciales.
 */
const { getCalendarClient } = vi.hoisted(() => ({ getCalendarClient: vi.fn() }));

vi.mock('../src/modules/calendar/calendar.client.js', () => ({
  getCalendarClient,
  getCalendarId: () => CALENDAR_ID,
  getRequestTimeoutMs: () => TIMEOUT_MS,
}));

const { calendarService } = await import('../src/modules/calendar/calendar.service.js');

/** Texto que jamás debe salir de la traducción: representa las tripas del proveedor. */
const PROVIDER_DETAIL = 'Detalle interno del proveedor con rutas y trazas';

function respondsWith(data: Record<string, unknown>): void {
  getCalendarClient.mockReturnValue({
    calendars: { get: vi.fn().mockResolvedValue({ data }) },
  });
}

function failsWith(error: unknown): void {
  getCalendarClient.mockReturnValue({
    calendars: { get: vi.fn().mockRejectedValue(error) },
  });
}

/** Un error con la forma que tienen los de Google. */
function providerError(status: number, reason?: string): Error {
  return Object.assign(new Error(PROVIDER_DETAIL), {
    status,
    response: {
      status,
      data: {
        error: {
          code: status,
          message: PROVIDER_DETAIL,
          errors: reason === undefined ? [] : [{ reason, message: PROVIDER_DETAIL }],
        },
      },
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('comprobación de la conexión', () => {
  it('devuelve el calendario cuando el acceso funciona', async () => {
    respondsWith({ id: CALENDAR_ID, summary: 'Compartido', timeZone: 'America/Bogota' });

    const resultado = await calendarService.checkConnection();

    expect(resultado.ok).toBe(true);
    expect(resultado.ok === true && resultado.value).toEqual({
      id: CALENDAR_ID,
      name: 'Compartido',
      timeZone: 'America/Bogota',
    });
  });

  it('pide el calendario configurado, con su tiempo máximo de espera', async () => {
    const get = vi.fn().mockResolvedValue({ data: { id: CALENDAR_ID } });
    getCalendarClient.mockReturnValue({ calendars: { get } });

    await calendarService.checkConnection();

    expect(get).toHaveBeenCalledWith({ calendarId: CALENDAR_ID }, { timeout: TIMEOUT_MS });
  });
});

describe('categorías de fallo', () => {
  const casos: ReadonlyArray<[string, unknown, string]> = [
    ['credencial inválida', providerError(401), 'unauthorized'],
    ['sin permiso sobre el calendario', providerError(403), 'forbidden'],
    [
      'límite de uso, que Google devuelve como 403',
      providerError(403, 'rateLimitExceeded'),
      'rate_limited',
    ],
    ['cuota diaria agotada', providerError(403, 'dailyLimitExceeded'), 'rate_limited'],
    ['calendario inexistente', providerError(404), 'not_found'],
    ['demasiadas peticiones', providerError(429), 'rate_limited'],
    ['fallo del servidor', providerError(503), 'unavailable'],
    [
      'tiempo de espera agotado',
      Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }),
      'unavailable',
    ],
    [
      'host inalcanzable',
      Object.assign(new Error('getaddrinfo'), { code: 'ENOTFOUND' }),
      'unavailable',
    ],
    ['algo que no parece un error', 'una cadena suelta', 'unavailable'],
  ];

  it.each(casos)('traduce %s a «%s»', async (_descripcion, error, esperado) => {
    failsWith(error);

    const resultado = await calendarService.checkConnection();

    expect(resultado.ok).toBe(false);
    expect(resultado.ok === false && resultado.error.kind).toBe(esperado);
  });

  it('no propaga las estructuras internas del proveedor', async () => {
    failsWith(providerError(403));

    const resultado = await calendarService.checkConnection();

    const serializado = JSON.stringify(resultado);
    expect(serializado).not.toContain(PROVIDER_DETAIL);
    expect(Object.keys(resultado.ok === false ? resultado.error : {})).toEqual(['kind', 'message']);
  });

  it('explica el fallo en términos de lo que hay que arreglar', async () => {
    failsWith(providerError(404));

    const resultado = await calendarService.checkConnection();

    expect(resultado.ok === false && resultado.error.message).toContain('compartido');
  });
});
