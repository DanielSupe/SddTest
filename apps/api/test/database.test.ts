import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { disconnectDatabase } from '../src/shared/db/index.js';

import { db, resetDatabase } from './support/database.js';

/**
 * Estas pruebas no ejercitan lógica: comprueban que el esquema sostiene por sí solo los requisitos
 * que no queremos confiar a que cada servicio se acuerde de respetarlos.
 */

const UNIQUE_VIOLATION = 'P2002';

function inOneHour(): Date {
  return new Date(Date.now() + 3_600_000);
}

async function createUser(email: string) {
  return db.user.create({ data: { email, passwordHash: 'hash-de-prueba' } });
}

beforeEach(resetDatabase);

afterAll(async () => {
  await disconnectDatabase();
});

describe('unicidad', () => {
  it('impide dos cuentas con el mismo correo', async () => {
    await createUser('persona@ejemplo.test');

    await expect(createUser('persona@ejemplo.test')).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });
  });

  it('impide dos autorizaciones para el mismo correo', async () => {
    await db.accessGrant.create({ data: { email: 'persona@ejemplo.test' } });

    await expect(
      db.accessGrant.create({ data: { email: 'persona@ejemplo.test' } }),
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });

  it('impide dos sesiones con el mismo resumen', async () => {
    const user = await createUser('persona@ejemplo.test');
    await db.session.create({
      data: { userId: user.id, digest: 'resumen-repetido', expiresAt: inOneHour() },
    });

    await expect(
      db.session.create({
        data: { userId: user.id, digest: 'resumen-repetido', expiresAt: inOneHour() },
      }),
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });

  it('impide dos códigos con el mismo resumen', async () => {
    const grant = await db.accessGrant.create({ data: { email: 'persona@ejemplo.test' } });
    await db.registrationCode.create({
      data: { grantId: grant.id, digest: 'resumen-repetido', expiresAt: inOneHour() },
    });

    const otro = await db.accessGrant.create({ data: { email: 'otra@ejemplo.test' } });

    await expect(
      db.registrationCode.create({
        data: { grantId: otro.id, digest: 'resumen-repetido', expiresAt: inOneHour() },
      }),
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });
});

describe('integridad referencial', () => {
  it('borra las sesiones al borrar la cuenta, para que no quede ninguna válida sin dueño', async () => {
    const user = await createUser('persona@ejemplo.test');
    await db.session.create({
      data: { userId: user.id, digest: 'resumen-de-sesion', expiresAt: inOneHour() },
    });

    await db.user.delete({ where: { id: user.id } });

    expect(await db.session.count()).toBe(0);
  });

  it('borra los códigos pendientes al borrar la autorización', async () => {
    const grant = await db.accessGrant.create({ data: { email: 'persona@ejemplo.test' } });
    await db.registrationCode.create({
      data: { grantId: grant.id, digest: 'resumen-de-codigo', expiresAt: inOneHour() },
    });

    await db.accessGrant.delete({ where: { id: grant.id } });

    expect(await db.registrationCode.count()).toBe(0);
  });

  it('conserva la autorización aunque desaparezca el administrador que la concedió', async () => {
    const admin = await createUser('admin@ejemplo.test');
    const grant = await db.accessGrant.create({
      data: { email: 'invitada@ejemplo.test', grantedById: admin.id },
    });

    await db.user.delete({ where: { id: admin.id } });

    const conservada = await db.accessGrant.findUnique({ where: { id: grant.id } });
    expect(conservada).not.toBeNull();
    expect(conservada?.grantedById).toBeNull();
  });
});

describe('decisiones del esquema', () => {
  it('marca a los miembros como tales por defecto', async () => {
    const user = await createUser('persona@ejemplo.test');

    expect(user.role).toBe('member');
  });

  it('deja las autorizaciones activas por defecto', async () => {
    const grant = await db.accessGrant.create({ data: { email: 'persona@ejemplo.test' } });

    expect(grant.status).toBe('active');
    expect(grant.revokedAt).toBeNull();
  });

  it('genera identificadores UUID de versión 7, ordenados en el tiempo', async () => {
    const user = await createUser('persona@ejemplo.test');

    // Formato 8-4-4-4-12: el primer carácter del tercer grupo es la versión.
    expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('guarda todas las fechas con zona horaria', async () => {
    const columnas = await db.$queryRaw<
      Array<{ table_name: string; column_name: string; data_type: string }>
    >`
      SELECT table_name, column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('users', 'access_grants', 'registration_codes', 'sessions')
        AND data_type LIKE 'timestamp%'
    `;

    expect(columnas.length).toBeGreaterThan(0);
    const sinZona = columnas.filter((columna) => columna.data_type !== 'timestamp with time zone');
    expect(sinZona).toEqual([]);
  });

  it('actualiza la marca de modificación al cambiar una fila', async () => {
    const user = await createUser('persona@ejemplo.test');

    const actualizado = await db.user.update({
      where: { id: user.id },
      data: { role: 'admin' },
    });

    expect(actualizado.updatedAt.getTime()).toBeGreaterThanOrEqual(user.updatedAt.getTime());
    expect(actualizado.createdAt.getTime()).toBe(user.createdAt.getTime());
  });
});
