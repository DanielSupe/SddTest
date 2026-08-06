import { emailSchema, type Role } from '@app/contracts';

import { config } from '../../config/index.js';
import { registrationCodes } from '../../shared/crypto/index.js';
import { db } from '../../shared/db/index.js';
import {
  ConflictError,
  ForbiddenError,
  InvalidInputError,
  NotFoundError,
} from '../../shared/errors/index.js';
import { type AuthenticatedUser } from '../../shared/http/index.js';
import { sessionsService } from '../auth/sessions.service.js';

import { type AccessEntry, type ConsumedCode, type IssuedAccessCode } from './access.types.js';

/** Un código sirve mientras no se haya gastado y no haya caducado. */
function pendingCode(now: Date) {
  return { consumedAt: null, expiresAt: { gt: now } };
}

export const accessService = {
  /**
   * Da fila propia a las direcciones declaradas como administradoras en la configuración.
   *
   * Sin esto, un administrador sembrado sería un caso aparte en todas partes: no aparecería en la
   * relación de accesos y no habría dónde colgarle un código si olvidara su contraseña. Con la
   * fila, todo el módulo trata a todo el mundo igual, y lo único especial de esas direcciones es
   * que no se pueden revocar desde aquí.
   */
  async ensureSeededGrants(): Promise<number> {
    for (const email of config.access.adminEmails) {
      await db.accessGrant.upsert({
        where: { email },
        // La configuración manda: si esa dirección estuviera revocada, vuelve a estar activa.
        update: { status: 'active', revokedAt: null },
        create: { email },
      });
    }

    return config.access.adminEmails.length;
  },

  /**
   * Autoriza una dirección y emite su primer código. El valor se devuelve **una sola vez**: de él
   * solo queda un resumen con clave.
   */
  async authorize(email: string, actor: AuthenticatedUser): Promise<IssuedAccessCode> {
    const normalized = normalizeEmail(email);
    const existing = await db.accessGrant.findUnique({
      where: { email: normalized },
      select: { id: true, status: true },
    });

    if (existing?.status === 'active') {
      throw new ConflictError('Esa dirección ya estaba autorizada.');
    }

    if (existing !== null) {
      // Estaba revocada: autorizarla de nuevo es la única forma de dejar entrar a alguien a quien
      // se le retiró el acceso, así que reactiva en lugar de rechazar.
      await db.accessGrant.update({
        where: { id: existing.id },
        data: { status: 'active', revokedAt: null, grantedById: actor.id },
      });
      return createCode(existing.id, normalized);
    }

    const created = await db.accessGrant.create({
      data: { email: normalized, grantedById: actor.id },
      select: { id: true },
    });

    return createCode(created.id, normalized);
  },

  /**
   * Emite un código nuevo, invalidando el anterior. Sirve tanto para quien nunca llegó a
   * registrarse como para quien necesita restablecer su contraseña.
   */
  async issueCode(grantId: string): Promise<IssuedAccessCode> {
    const grant = await db.accessGrant.findUnique({
      where: { id: grantId },
      select: { id: true, email: true, status: true },
    });

    if (grant === null) {
      throw new NotFoundError('esa autorización');
    }

    if (grant.status !== 'active') {
      throw new ConflictError('Esa dirección tiene el acceso revocado.');
    }

    return createCode(grant.id, grant.email);
  },

  /**
   * Retira el acceso: invalida los códigos pendientes, impide crear cuenta y cierra las sesiones
   * abiertas de esa persona.
   *
   * Las sesiones se cierran **antes** de marcar la revocación, a propósito. Si algo fallara entre
   * los dos pasos, la persona quedaría desconectada pero todavía autorizada —molesto y
   * recuperable—, en lugar de revocada pero con la sesión viva, que es una brecha.
   */
  async revoke(grantId: string, actor: AuthenticatedUser): Promise<void> {
    const grant = await db.accessGrant.findUnique({
      where: { id: grantId },
      select: { id: true, email: true, status: true },
    });

    if (grant === null) {
      throw new NotFoundError('esa autorización');
    }

    if (grant.email === actor.email) {
      throw new ForbiddenError('No puedes revocar tu propio acceso.');
    }

    if (isManagedFromConfig(grant.email)) {
      throw new ForbiddenError(
        'Esa dirección se gestiona desde la configuración de la aplicación.',
      );
    }

    const account = await db.user.findUnique({
      where: { email: grant.email },
      select: { id: true },
    });

    if (account !== null) {
      await sessionsService.revokeAllForUser(account.id);
    }

    await db.$transaction([
      db.registrationCode.deleteMany({ where: { grantId } }),
      db.accessGrant.update({
        where: { id: grantId },
        data: { status: 'revoked', revokedAt: new Date() },
      }),
    ]);
  },

  /**
   * La relación de accesos. Nunca incluye códigos ni datos derivados de contraseñas: de cada
   * dirección solo se dice si tiene uno pendiente.
   */
  async list(): Promise<AccessEntry[]> {
    const now = new Date();

    const grants = await db.accessGrant.findMany({
      orderBy: { email: 'asc' },
      select: {
        id: true,
        email: true,
        status: true,
        createdAt: true,
        revokedAt: true,
        codes: { where: pendingCode(now), select: { id: true }, take: 1 },
      },
    });

    // Una dirección declarada en la configuración aparece aunque todavía no tenga fila: el arranque
    // se la crea, pero la relación no debe depender de que eso haya ocurrido ya.
    const known = new Set(grants.map((grant) => grant.email));
    const seededWithoutGrant = config.access.adminEmails.filter((email) => !known.has(email));

    const accounts = await db.user.findMany({
      where: { email: { in: [...known, ...seededWithoutGrant] } },
      select: { email: true, role: true, createdAt: true },
    });
    const accountByEmail = new Map(accounts.map((account) => [account.email, account]));

    const fromGrants = grants.map((grant): AccessEntry => ({
      id: grant.id,
      email: grant.email,
      status: grant.status,
      account: toAccount(accountByEmail.get(grant.email)),
      hasPendingCode: grant.codes.length > 0,
      managedFromConfig: isManagedFromConfig(grant.email),
      createdAt: grant.createdAt,
      revokedAt: grant.revokedAt,
    }));

    const fromConfig = seededWithoutGrant.map((email): AccessEntry => ({
      id: null,
      email,
      status: 'active',
      account: toAccount(accountByEmail.get(email)),
      hasPendingCode: false,
      managedFromConfig: true,
      createdAt: new Date(0),
      revokedAt: null,
    }));

    return [...fromGrants, ...fromConfig].sort((a, b) => a.email.localeCompare(b.email));
  },

  /**
   * Canjea un código, de un solo uso.
   *
   * Devuelve `null` ante **cualquier** fallo —dirección desconocida, acceso revocado, código
   * incorrecto, caducado o ya usado— sin decir cuál. Quien llama no puede distinguirlos ni aunque
   * quisiera, que es justo lo que exige que el registro no sea un oráculo de qué direcciones
   * están autorizadas.
   */
  async consumeCode(email: string, code: string): Promise<ConsumedCode | null> {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      return null;
    }

    const now = new Date();
    const grant = await db.accessGrant.findUnique({
      where: { email: parsed.data },
      select: {
        id: true,
        status: true,
        codes: { where: pendingCode(now), select: { id: true, digest: true } },
      },
    });

    if (grant === null || grant.status !== 'active') {
      return null;
    }

    const matching = grant.codes.find((candidate) =>
      registrationCodes.matches(code, candidate.digest),
    );

    if (matching === undefined) {
      return null;
    }

    // La condición `consumedAt: null` va en la propia actualización: si dos peticiones llegan a la
    // vez con el mismo código, solo una de ellas modifica la fila.
    const { count } = await db.registrationCode.updateMany({
      where: { id: matching.id, consumedAt: null },
      data: { consumedAt: now },
    });

    return count === 1 ? { grantId: grant.id, email: parsed.data } : null;
  },

  /** Comprueba si una dirección puede entrar. La usa el acceso, además del registro. */
  async isAuthorized(email: string): Promise<boolean> {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      return false;
    }

    const grant = await db.accessGrant.findUnique({
      where: { email: parsed.data },
      select: { status: true },
    });

    return grant?.status === 'active';
  },

  /** Retira los códigos que ya no sirven: caducados o gastados. */
  async purgeUsableCodes(now: Date): Promise<number> {
    const { count } = await db.registrationCode.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { consumedAt: { not: null } }] },
    });

    return count;
  },
};

/**
 * Emite el código y borra el anterior en una sola transacción, para que no exista ni un instante
 * con dos códigos utilizables para la misma dirección.
 */
async function createCode(grantId: string, email: string): Promise<IssuedAccessCode> {
  const { value, digest } = registrationCodes.issue();
  const expiresAt = new Date(Date.now() + config.auth.registrationCode.ttlMs);

  await db.$transaction([
    db.registrationCode.deleteMany({ where: { grantId } }),
    db.registrationCode.create({ data: { grantId, digest, expiresAt } }),
  ]);

  return { email, code: value, expiresAt };
}

function isManagedFromConfig(email: string): boolean {
  return config.access.adminEmails.includes(email);
}

function toAccount(account: { role: Role; createdAt: Date } | undefined): AccessEntry['account'] {
  return account === undefined ? null : { role: account.role, createdAt: account.createdAt };
}

/**
 * Segunda línea: la entrada ya se valida en el borde, pero el servicio no da por hecho que quien
 * lo llama lo haya hecho.
 */
function normalizeEmail(value: string): string {
  const parsed = emailSchema.safeParse(value);

  if (!parsed.success) {
    throw new InvalidInputError([
      { path: 'email', message: 'no es una dirección de correo válida' },
    ]);
  }

  return parsed.data;
}
