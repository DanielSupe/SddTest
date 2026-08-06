import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { config } from '../src/config/index.js';
import { accessService } from '../src/modules/access/access.service.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { loginAttemptsService } from '../src/modules/auth/login-attempts.service.js';
import { sessionsService } from '../src/modules/auth/sessions.service.js';
import { usersService } from '../src/modules/users/users.service.js';
import { disconnectDatabase } from '../src/shared/db/index.js';
import {
  ConflictError,
  InvalidCredentialsError,
  InvalidInputError,
  RateLimitedError,
} from '../src/shared/errors/index.js';
import { type AuthenticatedUser } from '../src/shared/http/index.js';

import { db, resetDatabase } from './support/database.js';

const ADMIN_EMAIL = config.access.adminEmails[0] ?? '';
const PASSWORD = 'una-contraseña-larga';
const OTHER_PASSWORD = 'otra-contraseña-distinta';
const MEMBER = 'invitada@ejemplo.test';

let admin: AuthenticatedUser;

/** Autoriza una dirección y devuelve su código recién emitido. */
async function authorize(email: string): Promise<string> {
  const { code } = await accessService.authorize(email, admin);
  return code;
}

beforeEach(async () => {
  await resetDatabase();
  const created = await usersService.create({ email: ADMIN_EMAIL, password: PASSWORD });
  admin = { id: created.id, email: created.email, role: created.role };
  await accessService.ensureSeededGrants();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('arranque en frío: el administrador declarado', () => {
  it('crea su cuenta sin código, porque no hay nadie que pueda autorizarlo', async () => {
    await db.user.deleteMany({ where: { email: ADMIN_EMAIL } });

    const { user } = await authService.register({ email: ADMIN_EMAIL, password: PASSWORD });

    expect(user.email).toBe(ADMIN_EMAIL);
    expect(user.role).toBe('admin');
  });

  it('queda autenticado y puede administrar desde el primer momento', async () => {
    await db.user.deleteMany({ where: { email: ADMIN_EMAIL } });

    const { session } = await authService.register({ email: ADMIN_EMAIL, password: PASSWORD });
    const resuelta = await sessionsService.resolve(session.token, new Date());

    expect(resuelta?.user.role).toBe('admin');
  });

  it('una vez tiene cuenta, un segundo intento no revela que ya existe', async () => {
    const error = await capture(() =>
      authService.register({ email: ADMIN_EMAIL, password: 'otra-contraseña-larga' }),
    );

    expect(error).toBeInstanceOf(InvalidCredentialsError);
  });

  it('no abre esa puerta a nadie más: sin código no hay registro', async () => {
    await accessService.authorize(MEMBER, admin);

    await expect(
      authService.register({ email: MEMBER, password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(await usersService.findByEmail(MEMBER)).toBeNull();
  });
});

describe('creación de cuenta canjeando un código', () => {
  it('crea la cuenta, gasta el código y deja la sesión abierta', async () => {
    const code = await authorize(MEMBER);

    const { user, session } = await authService.register({
      email: MEMBER,
      code,
      password: PASSWORD,
    });

    expect(user.email).toBe(MEMBER);
    expect(user.role).toBe('member');
    expect(session.token.length).toBeGreaterThan(20);
    expect(await accessService.consumeCode(MEMBER, code)).toBeNull();
    expect(await sessionsService.resolve(session.token, new Date())).not.toBeNull();
  });

  it('rechaza igual una dirección no autorizada que un código equivocado', async () => {
    await authorize(MEMBER);

    const sinAutorizar = await capture(() =>
      authService.register({ email: 'nadie@ejemplo.test', code: 'inventado', password: PASSWORD }),
    );
    const codigoMalo = await capture(() =>
      authService.register({ email: MEMBER, code: 'inventado', password: PASSWORD }),
    );

    expect(sinAutorizar).toBeInstanceOf(InvalidCredentialsError);
    expect(codigoMalo).toBeInstanceOf(InvalidCredentialsError);
    expect((sinAutorizar as Error).message).toBe((codigoMalo as Error).message);
  });

  it('rechaza un código ya canjeado y otro caducado, con el mismo error', async () => {
    const usado = await authorize(MEMBER);
    await authService.register({ email: MEMBER, code: usado, password: PASSWORD });

    const otro = await authorize('otra@ejemplo.test');
    await db.registrationCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    await expect(
      authService.register({ email: MEMBER, code: usado, password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(
      authService.register({ email: 'otra@ejemplo.test', code: otro, password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('rechaza un código emitido para otra dirección', async () => {
    const code = await authorize(MEMBER);
    await authorize('otra@ejemplo.test');

    await expect(
      authService.register({ email: 'otra@ejemplo.test', code, password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('exige la longitud mínima de contraseña, y lo dice', async () => {
    const code = await authorize(MEMBER);

    const error = await capture(() =>
      authService.register({ email: MEMBER, code, password: 'corta' }),
    );

    expect(error).toBeInstanceOf(InvalidInputError);
    expect((error as InvalidInputError).details[0]?.message).toContain(
      String(config.auth.password.minLength),
    );
    expect(await usersService.findByEmail(MEMBER)).toBeNull();
  });

  it('rechaza registrar una dirección que ya tiene cuenta, sin alterar la existente', async () => {
    const primero = await authorize(MEMBER);
    await authService.register({ email: MEMBER, code: primero, password: PASSWORD });
    const grant = await db.accessGrant.findUniqueOrThrow({ where: { email: MEMBER } });
    const segundo = (await accessService.issueCode(grant.id)).code;

    await expect(
      authService.register({ email: MEMBER, code: segundo, password: OTHER_PASSWORD }),
    ).rejects.toBeInstanceOf(ConflictError);

    const credenciales = await usersService.findCredentials(MEMBER);
    expect(credenciales).not.toBeNull();
    await expect(authService.login({ email: MEMBER, password: PASSWORD })).resolves.toBeDefined();
  });
});

describe('acceso', () => {
  beforeEach(async () => {
    const code = await authorize(MEMBER);
    await authService.register({ email: MEMBER, code, password: PASSWORD });
  });

  it('deja entrar con la contraseña correcta', async () => {
    const { user, session } = await authService.login({ email: MEMBER, password: PASSWORD });

    expect(user.email).toBe(MEMBER);
    expect(await sessionsService.resolve(session.token, new Date())).not.toBeNull();
  });

  it('responde igual ante cuenta inexistente, contraseña errónea y acceso revocado', async () => {
    const grant = await db.accessGrant.findUniqueOrThrow({ where: { email: MEMBER } });
    await accessService.revoke(grant.id, admin);

    const inexistente = await capture(() =>
      authService.login({ email: 'nadie@ejemplo.test', password: PASSWORD }),
    );
    const contrasenaMala = await capture(() =>
      authService.login({ email: ADMIN_EMAIL, password: 'la-que-no-es' }),
    );
    const revocada = await capture(() => authService.login({ email: MEMBER, password: PASSWORD }));

    for (const error of [inexistente, contrasenaMala, revocada]) {
      expect(error).toBeInstanceOf(InvalidCredentialsError);
      expect((error as Error).message).toBe((inexistente as Error).message);
    }
  });

  it('no emite sesión cuando el acceso se rechaza', async () => {
    const antes = await db.session.count();

    await capture(() => authService.login({ email: MEMBER, password: 'la-que-no-es' }));

    expect(await db.session.count()).toBe(antes);
  });
});

describe('límite de intentos fallidos', () => {
  beforeEach(async () => {
    const code = await authorize(MEMBER);
    await authService.register({ email: MEMBER, code, password: PASSWORD });
  });

  it('bloquea tras superar los intentos permitidos, incluso con la contraseña correcta', async () => {
    for (let intento = 0; intento < config.auth.rateLimit.maxAttempts; intento += 1) {
      await capture(() => authService.login({ email: MEMBER, password: 'la-que-no-es' }));
    }

    const error = await capture(() => authService.login({ email: MEMBER, password: PASSWORD }));

    expect(error).toBeInstanceOf(RateLimitedError);
    expect((error as RateLimitedError).retryAfterMs).toBeGreaterThan(0);
  });

  it('no arrastra el bloqueo a otras direcciones', async () => {
    for (let intento = 0; intento < config.auth.rateLimit.maxAttempts; intento += 1) {
      await capture(() => authService.login({ email: MEMBER, password: 'la-que-no-es' }));
    }

    await expect(
      authService.login({ email: ADMIN_EMAIL, password: PASSWORD }),
    ).resolves.toBeDefined();
  });

  it('un acceso correcto pone el contador a cero', async () => {
    await capture(() => authService.login({ email: MEMBER, password: 'la-que-no-es' }));
    await authService.login({ email: MEMBER, password: PASSWORD });

    expect(await db.loginAttempt.count({ where: { email: MEMBER } })).toBe(0);
  });

  it('retira las anotaciones que ya no bloquean a nadie', async () => {
    await capture(() => authService.login({ email: MEMBER, password: 'la-que-no-es' }));
    const muyPorDelante = new Date(Date.now() + config.auth.rateLimit.windowMs * 10);

    expect(await loginAttemptsService.purgeSettled(muyPorDelante)).toBe(1);
  });
});

describe('restablecimiento de contraseña', () => {
  beforeEach(async () => {
    const code = await authorize(MEMBER);
    await authService.register({ email: MEMBER, code, password: PASSWORD });
  });

  it('sustituye la contraseña y cierra todas las sesiones', async () => {
    const abierta = await authService.login({ email: MEMBER, password: PASSWORD });
    const grant = await db.accessGrant.findUniqueOrThrow({ where: { email: MEMBER } });
    const { code } = await accessService.issueCode(grant.id);

    await authService.resetPassword({ email: MEMBER, code, newPassword: OTHER_PASSWORD });

    expect(await sessionsService.resolve(abierta.session.token, new Date())).toBeNull();
    await expect(
      authService.login({ email: MEMBER, password: OTHER_PASSWORD }),
    ).resolves.toBeDefined();
    await expect(authService.login({ email: MEMBER, password: PASSWORD })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
  });

  it('gasta el código: no sirve dos veces', async () => {
    const grant = await db.accessGrant.findUniqueOrThrow({ where: { email: MEMBER } });
    const { code } = await accessService.issueCode(grant.id);
    await authService.resetPassword({ email: MEMBER, code, newPassword: OTHER_PASSWORD });

    await expect(
      authService.resetPassword({ email: MEMBER, code, newPassword: 'una-tercera-contraseña' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('sin código vigente no hay restablecimiento', async () => {
    await expect(
      authService.resetPassword({ email: MEMBER, code: 'inventado', newPassword: OTHER_PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('levanta el bloqueo por intentos fallidos', async () => {
    for (let intento = 0; intento < config.auth.rateLimit.maxAttempts; intento += 1) {
      await capture(() => authService.login({ email: MEMBER, password: 'la-que-no-es' }));
    }
    const grant = await db.accessGrant.findUniqueOrThrow({ where: { email: MEMBER } });
    const { code } = await accessService.issueCode(grant.id);

    await authService.resetPassword({ email: MEMBER, code, newPassword: OTHER_PASSWORD });

    await expect(
      authService.login({ email: MEMBER, password: OTHER_PASSWORD }),
    ).resolves.toBeDefined();
  });
});

describe('cambio de contraseña', () => {
  it('conserva la sesión desde la que se pide y cierra las demás', async () => {
    const code = await authorize(MEMBER);
    const registro = await authService.register({ email: MEMBER, code, password: PASSWORD });
    const otraSesion = await authService.login({ email: MEMBER, password: PASSWORD });

    await authService.changePassword({
      userId: registro.user.id,
      sessionId: registro.session.id,
      currentPassword: PASSWORD,
      newPassword: OTHER_PASSWORD,
    });

    expect(await sessionsService.resolve(registro.session.token, new Date())).not.toBeNull();
    expect(await sessionsService.resolve(otraSesion.session.token, new Date())).toBeNull();
  });

  it('rechaza si la contraseña actual no coincide, y no la modifica', async () => {
    const code = await authorize(MEMBER);
    const registro = await authService.register({ email: MEMBER, code, password: PASSWORD });

    await expect(
      authService.changePassword({
        userId: registro.user.id,
        sessionId: registro.session.id,
        currentPassword: 'la-que-no-es',
        newPassword: OTHER_PASSWORD,
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    await expect(authService.login({ email: MEMBER, password: PASSWORD })).resolves.toBeDefined();
  });
});

describe('sesiones', () => {
  it('rechaza una sesión caducada y una cerrada, igual que una inexistente', async () => {
    const code = await authorize(MEMBER);
    const { session } = await authService.register({ email: MEMBER, code, password: PASSWORD });

    const enElFuturo = new Date(Date.now() + config.auth.session.ttlMs + 1000);
    expect(await sessionsService.resolve(session.token, enElFuturo)).toBeNull();
    expect(await sessionsService.resolve('valor-inventado', new Date())).toBeNull();

    await authService.logout(session.id);
    expect(await sessionsService.resolve(session.token, new Date())).toBeNull();
  });

  it('el cierre de una sesión no afecta a las demás ni borra la cuenta', async () => {
    const code = await authorize(MEMBER);
    const primera = await authService.register({ email: MEMBER, code, password: PASSWORD });
    const segunda = await authService.login({ email: MEMBER, password: PASSWORD });

    await authService.logout(primera.session.id);

    expect(await sessionsService.resolve(segunda.session.token, new Date())).not.toBeNull();
    expect(await usersService.findByEmail(MEMBER)).not.toBeNull();
  });

  it('resuelve la sesión a la persona y su rol', async () => {
    const { session } = await authService.login({ email: ADMIN_EMAIL, password: PASSWORD });

    const resuelta = await sessionsService.resolve(session.token, new Date());

    expect(resuelta?.user.email).toBe(ADMIN_EMAIL);
    expect(resuelta?.user.role).toBe('admin');
  });

  it('guarda solo el resumen del valor entregado al navegador', async () => {
    const { session } = await authService.login({ email: ADMIN_EMAIL, password: PASSWORD });

    const filas = await db.session.findMany({ select: { digest: true } });

    expect(filas.some((fila) => fila.digest === session.token)).toBe(false);
  });

  it('retira las sesiones caducadas', async () => {
    await authService.login({ email: ADMIN_EMAIL, password: PASSWORD });
    const enElFuturo = new Date(Date.now() + config.auth.session.ttlMs + 1000);

    expect(await sessionsService.purgeExpired(enElFuturo)).toBe(1);
  });
});

/** Ejecuta algo que debe fallar y devuelve el error, para poder compararlos entre sí. */
async function capture(operation: () => Promise<unknown>): Promise<unknown> {
  try {
    await operation();
  } catch (error) {
    return error;
  }
  throw new Error('se esperaba que la operación fuera rechazada');
}
