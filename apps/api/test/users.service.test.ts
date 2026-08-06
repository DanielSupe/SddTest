import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { config } from '../src/config/index.js';
import { usersService } from '../src/modules/users/users.service.js';
import { passwordHasher } from '../src/shared/crypto/index.js';
import { disconnectDatabase } from '../src/shared/db/index.js';
import { ConflictError, InvalidInputError } from '../src/shared/errors/index.js';

import { db, resetDatabase } from './support/database.js';

/** Declarado en `.env.test`: es el correo que la configuración marca como administrador. */
const ADMIN_EMAIL = config.access.adminEmails[0] ?? '';

const PASSWORD = 'una-contraseña-larga';

beforeEach(resetDatabase);

afterAll(async () => {
  await disconnectDatabase();
});

describe('creación de cuentas', () => {
  it('crea a quien no está declarado como administrador con rol de miembro', async () => {
    const user = await usersService.create({ email: 'persona@ejemplo.test', password: PASSWORD });

    expect(user.role).toBe('member');
    expect(user.email).toBe('persona@ejemplo.test');
    expect(user.id).not.toBe('');
  });

  it('da rol de administrador a quien está declarado en la configuración', async () => {
    const user = await usersService.create({ email: ADMIN_EMAIL, password: PASSWORD });

    expect(user.role).toBe('admin');
  });

  it('normaliza la dirección antes de guardarla, para que no haya dos cuentas de la misma persona', async () => {
    const user = await usersService.create({
      email: '  Persona@Ejemplo.Test ',
      password: PASSWORD,
    });

    expect(user.email).toBe('persona@ejemplo.test');
    expect(await usersService.findByEmail('PERSONA@ejemplo.test')).not.toBeNull();
  });

  it('reconoce como administrador un correo declarado aunque llegue con otra caja', async () => {
    const user = await usersService.create({
      email: ADMIN_EMAIL.toUpperCase(),
      password: PASSWORD,
    });

    expect(user.role).toBe('admin');
  });

  it('rechaza una dirección que no es un correo', async () => {
    await expect(
      usersService.create({ email: 'esto-no-es-un-correo', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidInputError);
  });

  it('rechaza una segunda cuenta con el mismo correo sin alterar la existente', async () => {
    const original = await usersService.create({
      email: 'persona@ejemplo.test',
      password: PASSWORD,
    });

    await expect(
      usersService.create({ email: 'persona@ejemplo.test', password: 'otra-contraseña-larga' }),
    ).rejects.toBeInstanceOf(ConflictError);

    const credenciales = await usersService.findCredentials('persona@ejemplo.test');
    expect(credenciales?.id).toBe(original.id);
    expect(await passwordHasher.verify(credenciales?.passwordHash ?? '', PASSWORD)).toBe(true);
  });
});

describe('lo que sale del módulo', () => {
  it('no incluye nada derivado de la contraseña', async () => {
    const user = await usersService.create({ email: 'persona@ejemplo.test', password: PASSWORD });

    expect(Object.keys(user).sort()).toEqual(['createdAt', 'email', 'id', 'role']);
    expect(JSON.stringify(user)).not.toContain('argon2');
  });

  it('guarda la contraseña derivada, nunca en claro', async () => {
    await usersService.create({ email: 'persona@ejemplo.test', password: PASSWORD });

    const filas = await db.$queryRaw<Array<{ password_hash: string }>>`
      SELECT password_hash FROM users WHERE email = 'persona@ejemplo.test'
    `;

    expect(filas[0]?.password_hash).not.toContain(PASSWORD);
    expect(filas[0]?.password_hash).toMatch(/^\$argon2id\$/);
  });
});

describe('consultas', () => {
  it('encuentra por identificador y por correo, y devuelve nada cuando no existe', async () => {
    const creada = await usersService.create({ email: 'persona@ejemplo.test', password: PASSWORD });

    expect((await usersService.findById(creada.id))?.email).toBe('persona@ejemplo.test');
    expect(await usersService.findByEmail('nadie@ejemplo.test')).toBeNull();
    expect(await usersService.findById('00000000-0000-7000-8000-000000000000')).toBeNull();
  });

  it('devuelve las credenciales solo a quien las pide expresamente', async () => {
    await usersService.create({ email: 'persona@ejemplo.test', password: PASSWORD });

    const credenciales = await usersService.findCredentials('persona@ejemplo.test');

    expect(credenciales?.passwordHash).toBeDefined();
    expect(await passwordHasher.verify(credenciales?.passwordHash ?? '', PASSWORD)).toBe(true);
    expect(await passwordHasher.verify(credenciales?.passwordHash ?? '', 'otra')).toBe(false);
  });
});

describe('reconciliación de roles al arrancar', () => {
  it('asciende a quien ha entrado en la lista de administradores', async () => {
    // Se crea como miembro saltándose el servicio, que es lo que pasaría si su correo se hubiera
    // añadido a la configuración después de que la persona ya tuviera cuenta.
    await db.user.create({
      data: { email: ADMIN_EMAIL, passwordHash: 'da-igual', role: 'member' },
    });

    const resultado = await usersService.reconcileAdminRoles();

    expect(resultado.promoted).toBe(1);
    expect((await usersService.findByEmail(ADMIN_EMAIL))?.role).toBe('admin');
  });

  it('degrada a quien ha salido de la lista, sin borrar su cuenta', async () => {
    await db.user.create({
      data: { email: 'exadmin@ejemplo.test', passwordHash: 'da-igual', role: 'admin' },
    });

    const resultado = await usersService.reconcileAdminRoles();

    expect(resultado.demoted).toBe(1);
    const degradado = await usersService.findByEmail('exadmin@ejemplo.test');
    expect(degradado).not.toBeNull();
    expect(degradado?.role).toBe('member');
  });

  it('no toca a nadie cuando los roles ya coinciden con la configuración', async () => {
    await usersService.create({ email: ADMIN_EMAIL, password: PASSWORD });
    await usersService.create({ email: 'miembro@ejemplo.test', password: PASSWORD });

    const resultado = await usersService.reconcileAdminRoles();

    expect(resultado).toEqual({ promoted: 0, demoted: 0 });
  });
});
