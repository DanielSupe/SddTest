import { describe, expect, it } from 'vitest';

import { pingDatabase, type DatabaseProbe } from '../src/shared/db/client.js';

function probe(behaviour: () => Promise<unknown>): DatabaseProbe {
  return {
    $queryRaw: behaviour,
  };
}

describe('comprobación de la base de datos', () => {
  it('confirma cuando la consulta responde', async () => {
    const status = await pingDatabase(
      probe(() => Promise.resolve([{ '?column?': 1 }])),
      1000,
    );

    expect(status).toEqual({ ok: true });
  });

  it('devuelve el motivo cuando la consulta falla, en lugar de tragárselo', async () => {
    const status = await pingDatabase(
      probe(() => Promise.reject(new Error('connect ECONNREFUSED'))),
      1000,
    );

    expect(status.ok).toBe(false);
    expect(status.ok === false && status.reason).toContain('ECONNREFUSED');
  });

  it('rescata el código del error cuando el mensaje viene vacío', async () => {
    // Es exactamente lo que hace Prisma al no poder conectar: mensaje inútil, motivo en `code`.
    const opaco = Object.assign(new Error('\nInvalid `prisma.$queryRaw()` invocation:\n\n\n'), {
      code: 'ECONNREFUSED',
    });

    const status = await pingDatabase(
      probe(() => Promise.reject(opaco)),
      1000,
    );

    expect(status.ok === false && status.reason).toContain('ECONNREFUSED');
  });

  it('no se queda esperando indefinidamente a una base de datos colgada', async () => {
    const status = await pingDatabase(
      probe(() => new Promise(() => {})),
      20,
    );

    expect(status.ok).toBe(false);
    expect(status.ok === false && status.reason).toContain('no respondió');
  });
});
