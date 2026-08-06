import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { config } from '../src/config/index.js';
import { accessService } from '../src/modules/access/access.service.js';
import { usersService } from '../src/modules/users/users.service.js';
import { type AuthenticatedUser } from '../src/shared/http/index.js';
import { disconnectDatabase } from '../src/shared/db/index.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../src/shared/errors/index.js';

import { db, resetDatabase } from './support/database.js';

const ADMIN_EMAIL = config.access.adminEmails[0] ?? '';
const PASSWORD = 'una-contraseña-larga';

let admin: AuthenticatedUser;

beforeEach(async () => {
  await resetDatabase();
  const created = await usersService.create({ email: ADMIN_EMAIL, password: PASSWORD });
  admin = { id: created.id, email: created.email, role: created.role };
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('autorización de un correo', () => {
  it('registra la dirección y entrega un código', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);

    expect(emitido.email).toBe('invitada@ejemplo.test');
    expect(emitido.code.length).toBeGreaterThan(20);
    expect(emitido.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(await accessService.isAuthorized('invitada@ejemplo.test')).toBe(true);
  });

  it('guarda solo el resumen del código, nunca su valor', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);

    const filas = await db.registrationCode.findMany({ select: { digest: true } });
    expect(filas).toHaveLength(1);
    expect(filas[0]?.digest).not.toBe(emitido.code);
    expect(filas[0]?.digest).not.toContain(emitido.code);
  });

  it('normaliza la dirección antes de autorizarla', async () => {
    await accessService.authorize('  Invitada@Ejemplo.Test  ', admin);

    expect(await accessService.isAuthorized('invitada@ejemplo.test')).toBe(true);
  });

  it('rechaza autorizar dos veces la misma dirección, sin duplicarla', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);

    await expect(accessService.authorize('invitada@ejemplo.test', admin)).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(await db.accessGrant.count({ where: { email: 'invitada@ejemplo.test' } })).toBe(1);
  });

  it('vuelve a dejar entrar a quien se le revocó el acceso', async () => {
    const primera = await accessService.authorize('invitada@ejemplo.test', admin);
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });
    await accessService.revoke(grant.id, admin);

    const segunda = await accessService.authorize('invitada@ejemplo.test', admin);

    expect(segunda.code).not.toBe(primera.code);
    expect(await accessService.isAuthorized('invitada@ejemplo.test')).toBe(true);
  });

  it('anota qué administrador la concedió', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);

    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });
    expect(grant.grantedById).toBe(admin.id);
  });
});

describe('emisión de un código nuevo', () => {
  it('invalida el anterior, de modo que solo uno sirve', async () => {
    const primero = await accessService.authorize('invitada@ejemplo.test', admin);
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });

    const segundo = await accessService.issueCode(grant.id);

    expect(await accessService.consumeCode('invitada@ejemplo.test', primero.code)).toBeNull();
    expect(await accessService.consumeCode('invitada@ejemplo.test', segundo.code)).not.toBeNull();
  });

  it('falla si la autorización no existe', async () => {
    await expect(
      accessService.issueCode('00000000-0000-7000-8000-000000000000'),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('falla si la dirección tiene el acceso revocado', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });
    await accessService.revoke(grant.id, admin);

    await expect(accessService.issueCode(grant.id)).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('canje de un código', () => {
  it('funciona una sola vez', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);

    expect(await accessService.consumeCode('invitada@ejemplo.test', emitido.code)).not.toBeNull();
    expect(await accessService.consumeCode('invitada@ejemplo.test', emitido.code)).toBeNull();
  });

  it('no distingue entre sus motivos de fallo', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);

    const desconocida = await accessService.consumeCode('nadie@ejemplo.test', emitido.code);
    const codigoErroneo = await accessService.consumeCode('invitada@ejemplo.test', 'inventado');
    const otraDireccion = await accessService.consumeCode('otra@ejemplo.test', emitido.code);
    const correoInvalido = await accessService.consumeCode('no-es-un-correo', emitido.code);

    expect([desconocida, codigoErroneo, otraDireccion, correoInvalido]).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('rechaza un código caducado', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);
    await db.registrationCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    expect(await accessService.consumeCode('invitada@ejemplo.test', emitido.code)).toBeNull();
  });

  it('rechaza el código de una dirección revocada', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });
    await accessService.revoke(grant.id, admin);

    expect(await accessService.consumeCode('invitada@ejemplo.test', emitido.code)).toBeNull();
  });
});

describe('revocación', () => {
  it('cierra de inmediato las sesiones abiertas de esa persona', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);
    const cuenta = await usersService.create({
      email: 'invitada@ejemplo.test',
      password: PASSWORD,
    });
    await db.session.create({
      data: {
        userId: cuenta.id,
        digest: 'resumen-de-sesion',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });

    await accessService.revoke(grant.id, admin);

    expect(await db.session.count({ where: { userId: cuenta.id } })).toBe(0);
    expect(await accessService.isAuthorized('invitada@ejemplo.test')).toBe(false);
  });

  it('invalida los códigos pendientes', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });

    await accessService.revoke(grant.id, admin);

    expect(await db.registrationCode.count({ where: { grantId: grant.id } })).toBe(0);
  });

  it('conserva la cuenta: revocar no es borrar a la persona', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);
    await usersService.create({ email: 'invitada@ejemplo.test', password: PASSWORD });
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });

    await accessService.revoke(grant.id, admin);

    expect(await usersService.findByEmail('invitada@ejemplo.test')).not.toBeNull();
  });

  it('impide que un administrador se revoque a sí mismo', async () => {
    await accessService.ensureSeededGrants();
    const propio = await db.accessGrant.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });

    await expect(accessService.revoke(propio.id, admin)).rejects.toBeInstanceOf(ForbiddenError);
    expect(await accessService.isAuthorized(ADMIN_EMAIL)).toBe(true);
  });

  it('impide revocar a un administrador declarado en la configuración', async () => {
    await accessService.ensureSeededGrants();
    const sembrado = await db.accessGrant.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });
    const otroAdmin: AuthenticatedUser = {
      id: admin.id,
      email: 'otro-admin@ejemplo.test',
      role: 'admin',
    };

    await expect(accessService.revoke(sembrado.id, otroAdmin)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('falla si la autorización no existe', async () => {
    await expect(
      accessService.revoke('00000000-0000-7000-8000-000000000000', admin),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('relación de accesos', () => {
  it('dice de cada dirección si tiene cuenta, con qué rol y si le queda código pendiente', async () => {
    await accessService.ensureSeededGrants();
    await accessService.authorize('invitada@ejemplo.test', admin);
    await accessService.authorize('sin-cuenta@ejemplo.test', admin);
    await usersService.create({ email: 'invitada@ejemplo.test', password: PASSWORD });

    const relacion = await accessService.list();
    const invitada = relacion.find((entrada) => entrada.email === 'invitada@ejemplo.test');
    const sinCuenta = relacion.find((entrada) => entrada.email === 'sin-cuenta@ejemplo.test');

    expect(invitada?.account?.role).toBe('member');
    expect(invitada?.hasPendingCode).toBe(true);
    expect(sinCuenta?.account).toBeNull();
  });

  it('marca las direcciones que se gestionan desde la configuración', async () => {
    await accessService.ensureSeededGrants();
    await accessService.authorize('invitada@ejemplo.test', admin);

    const relacion = await accessService.list();

    expect(relacion.find((entrada) => entrada.email === ADMIN_EMAIL)?.managedFromConfig).toBe(true);
    expect(
      relacion.find((entrada) => entrada.email === 'invitada@ejemplo.test')?.managedFromConfig,
    ).toBe(false);
  });

  it('incluye al administrador sembrado aunque el arranque no haya creado su fila', async () => {
    const relacion = await accessService.list();
    const sembrado = relacion.find((entrada) => entrada.email === ADMIN_EMAIL);

    expect(sembrado).toBeDefined();
    expect(sembrado?.id).toBeNull();
    expect(sembrado?.account?.role).toBe('admin');
  });

  it('no revela ningún código ni nada derivado de una contraseña', async () => {
    const emitido = await accessService.authorize('invitada@ejemplo.test', admin);

    const serializada = JSON.stringify(await accessService.list());

    expect(serializada).not.toContain(emitido.code);
    expect(serializada).not.toContain('argon2');
    expect(serializada).not.toContain('digest');
    expect(serializada).not.toContain('passwordHash');
  });

  it('deja ver a quien ha sido revocado, para poder volver a autorizarlo', async () => {
    await accessService.authorize('invitada@ejemplo.test', admin);
    const grant = await db.accessGrant.findUniqueOrThrow({
      where: { email: 'invitada@ejemplo.test' },
    });
    await accessService.revoke(grant.id, admin);

    const entrada = (await accessService.list()).find(
      (fila) => fila.email === 'invitada@ejemplo.test',
    );

    expect(entrada?.status).toBe('revoked');
    expect(entrada?.revokedAt).not.toBeNull();
  });
});

describe('siembra y purga', () => {
  it('crea la fila de cada administrador declarado, sin duplicarla al repetirse', async () => {
    await accessService.ensureSeededGrants();
    await accessService.ensureSeededGrants();

    expect(await db.accessGrant.count({ where: { email: ADMIN_EMAIL } })).toBe(1);
    expect(await accessService.isAuthorized(ADMIN_EMAIL)).toBe(true);
  });

  it('retira los códigos caducados y los ya gastados', async () => {
    const primero = await accessService.authorize('invitada@ejemplo.test', admin);
    await accessService.consumeCode('invitada@ejemplo.test', primero.code);
    await accessService.authorize('otra@ejemplo.test', admin);
    await db.registrationCode.updateMany({
      where: { grant: { email: 'otra@ejemplo.test' } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const retirados = await accessService.purgeUsableCodes(new Date());

    expect(retirados).toBe(2);
    expect(await db.registrationCode.count()).toBe(0);
  });
});
