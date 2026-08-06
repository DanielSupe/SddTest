import { type ApiErrorBody } from '@app/contracts';

import { config } from '../config/index.js';

/**
 * Cliente HTTP de la API.
 *
 * Dos decisiones que lo gobiernan todo:
 *
 * 1. `credentials: 'include'` en cada petición. La sesión vive en una cookie inaccesible desde
 *    JavaScript; sin esto el navegador no la enviaría a otro dominio y nada funcionaría en
 *    despliegue, aunque en local pareciera ir bien.
 * 2. Un 401 no es un error cualquiera: significa que la sesión ya no vale. Se avisa a quien
 *    escuche para que la aplicación entera pase a estado «sin sesión» en lugar de que cada
 *    pantalla lo descubra por su cuenta.
 */

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: ReadonlyArray<{ path: string; message: string }>;

  constructor(
    status: number,
    body: { code: string; message: string; details?: Array<{ path: string; message: string }> },
  ) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.details = body.details ?? [];
  }
}

const UNAUTHENTICATED = 401;
const NO_CONTENT = 204;

type SessionLostListener = () => void;

let onSessionLost: SessionLostListener | null = null;

/** Lo usa el estado de sesión para enterarse de que la cookie ha dejado de valer. */
export function whenSessionLost(listener: SessionLostListener): void {
  onSessionLost = listener;
}

export async function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T | null> {
  let response: Response;

  try {
    response = await fetch(`${config.api.baseUrl}${path}`, {
      method,
      credentials: 'include',
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    // El servidor no responde: ni siquiera hay una respuesta que interpretar.
    throw new ApiError(0, {
      code: 'NETWORK_ERROR',
      message: 'No hemos podido contactar con el servidor. Comprueba tu conexión.',
    });
  }

  if (response.status === UNAUTHENTICATED) {
    onSessionLost?.();
  }

  if (response.status === NO_CONTENT) {
    return null;
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, toErrorBody(payload));
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string): Promise<T | null> => apiRequest<T>('GET', path),
  post: <T>(path: string, body?: unknown): Promise<T | null> => apiRequest<T>('POST', path, body),
};

/** Si la respuesta de error no tiene la forma esperada, no se inventa nada: se dice en genérico. */
function toErrorBody(payload: unknown): {
  code: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
} {
  const body = payload as Partial<ApiErrorBody> | null;
  const error = body?.error;

  if (error === undefined || typeof error.message !== 'string') {
    return { code: 'UNEXPECTED_RESPONSE', message: 'Ha ocurrido un error inesperado.' };
  }

  return {
    code: error.code,
    message: error.message,
    ...(error.details === undefined ? {} : { details: [...error.details] }),
  };
}
