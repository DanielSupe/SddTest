import { z } from 'zod';

/**
 * Único punto del frontend que lee el entorno.
 *
 * A diferencia de la API, aquí las variables se resuelven al **construir**: lo que llega al
 * navegador es su valor ya incrustado. De ahí dos consecuencias que conviene tener presentes:
 * cambiar una obliga a reconstruir, y nada de lo que se ponga aquí es secreto, porque viaja
 * dentro del paquete que se descarga.
 *
 * Por eso la configuración del frontend es deliberadamente mínima.
 */

const schema = z.object({
  VITE_API_BASE_URL: z.url({ error: 'debe ser la dirección base de la API' }),
  VITE_APP_NAME: z.string().min(1, { error: 'no puede estar vacío' }),
});

export interface WebConfig {
  readonly api: { readonly baseUrl: string };
  readonly app: { readonly name: string };
}

const result = schema.safeParse(import.meta.env);

if (!result.success) {
  const detalle = result.error.issues
    .map((issue) => `  · ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  throw new Error(
    `La configuración del frontend no es válida. Revisa estas variables:\n\n${detalle}\n\n` +
      'Todas las claves reconocidas están en apps/web/.env.example.',
  );
}

export const config: WebConfig = Object.freeze({
  api: Object.freeze({ baseUrl: result.data.VITE_API_BASE_URL.replace(/\/$/, '') }),
  app: Object.freeze({ name: result.data.VITE_APP_NAME }),
});
