import { PrismaPg } from '@prisma/adapter-pg';

import { type DatabaseSection } from '../../config/types.js';
import { PrismaClient } from '../../generated/prisma/client.js';

/**
 * Resultado de comprobar la disponibilidad de la base de datos. El motivo del fallo se devuelve
 * en lugar de tragarse: quien llama decide si lo registra o lo traduce.
 */
export type DatabaseStatus =
  { readonly ok: true } | { readonly ok: false; readonly reason: string };

/** Lo mínimo que `pingDatabase` necesita. `PrismaClient` lo cumple. */
export interface DatabaseProbe {
  $queryRaw(strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
}

/**
 * Desde Prisma 7 la conexión se entrega en un adaptador de driver, no en el esquema. Eso encaja
 * con la regla del proyecto: la URL sale de `config`, y el esquema no sabe nada del entorno.
 *
 * Construir el cliente no abre ninguna conexión: Prisma conecta con la primera consulta.
 */
export function createDatabaseClient(db: DatabaseSection): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg(db.url) });
}

/**
 * Una consulta trivial con tiempo máximo. Sirve a la comprobación de salud, que debe responder
 * incluso cuando la base de datos está colgada y no rechaza por su cuenta.
 */
export async function pingDatabase(
  client: DatabaseProbe,
  timeoutMs: number,
): Promise<DatabaseStatus> {
  try {
    await withTimeout(client.$queryRaw`SELECT 1`, timeoutMs);
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: describeFailure(error) };
  }
}

/**
 * Prisma envuelve los fallos de conexión en un error cuyo `message` no dice nada —«Invalid
 * invocation»— y deja el motivo real en `code`. Sin juntarlos, la comprobación de salud informa de
 * que la base de datos no responde sin decir por qué.
 */
function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }

  const message = error.message.trim();
  const code = (error as { code?: unknown }).code;

  if (typeof code === 'string' && code.length > 0) {
    return message.length > 0 ? `${code}: ${message}` : code;
  }

  return message.length > 0 ? message : error.name;
}

async function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error(`la base de datos no respondió en ${timeoutMs} ms`)),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
