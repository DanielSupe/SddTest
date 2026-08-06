import { config } from '../../config/index.js';
import { sessionTokens } from '../../shared/crypto/index.js';
import { db } from '../../shared/db/index.js';
import { type AuthenticatedUser } from '../../shared/http/index.js';

/**
 * Ciclo de vida de las sesiones, sin nada que ver con credenciales.
 *
 * Está separado del resto del módulo `auth` a propósito: `access` necesita cerrar sesiones al
 * revocar un acceso, y `auth` necesita canjear códigos de `access`. Si ambas cosas vivieran en el
 * mismo archivo, los dos módulos se importarían mutuamente. Este no importa a ninguno de ellos,
 * así que la dependencia va en un solo sentido.
 */

export interface IssuedSession {
  readonly id: string;
  /** El valor que viaja en la cookie. Solo existe aquí: la base guarda su resumen con clave. */
  readonly token: string;
  readonly expiresAt: Date;
}

export interface ResolvedSession {
  readonly id: string;
  readonly user: AuthenticatedUser;
}

export const sessionsService = {
  async issue(userId: string, now: Date): Promise<IssuedSession> {
    const { value, digest } = sessionTokens.issue();
    const expiresAt = new Date(now.getTime() + config.auth.session.ttlMs);

    const session = await db.session.create({
      data: { userId, digest, expiresAt, lastSeenAt: now },
      select: { id: true },
    });

    return { id: session.id, token: value, expiresAt };
  },

  /**
   * Resuelve el valor de la cookie a una persona y su rol, o devuelve `null` si la sesión no
   * existe, ya caducó o fue cerrada.
   *
   * La búsqueda es por el resumen, no por el valor: quien lea la base no encuentra nada que pueda
   * presentar como cookie, y sin el secreto de servidor tampoco puede calcular un resumen válido.
   */
  async resolve(token: string, now: Date): Promise<ResolvedSession | null> {
    const session = await db.session.findUnique({
      where: { digest: sessionTokens.digest(token) },
      select: {
        id: true,
        expiresAt: true,
        user: { select: { id: true, email: true, role: true } },
      },
    });

    if (session === null || session.expiresAt <= now) {
      return null;
    }

    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });

    return { id: session.id, user: session.user };
  },

  /** Cierra una sesión concreta. No afecta a las demás de esa persona. */
  async revoke(sessionId: string): Promise<void> {
    await db.session.deleteMany({ where: { id: sessionId } });
  },

  /**
   * Cierra todas las sesiones de una persona. Lo usan la revocación de acceso y el
   * restablecimiento de contraseña.
   *
   * @returns cuántas sesiones se cerraron.
   */
  async revokeAllForUser(userId: string): Promise<number> {
    const { count } = await db.session.deleteMany({ where: { userId } });
    return count;
  },

  /**
   * Cierra todas las sesiones de una persona salvo una. Lo usa el cambio de contraseña, que
   * conserva la sesión desde la que se hizo el cambio.
   */
  async revokeAllForUserExcept(userId: string, keepSessionId: string): Promise<number> {
    const { count } = await db.session.deleteMany({
      where: { userId, id: { not: keepSessionId } },
    });
    return count;
  },

  /**
   * Borra las sesiones caducadas. Ya no sirven para entrar —su fecha se comprueba al validarlas—,
   * pero conviene no dejarlas acumularse.
   */
  async purgeExpired(now: Date): Promise<number> {
    const { count } = await db.session.deleteMany({ where: { expiresAt: { lt: now } } });
    return count;
  },
};
