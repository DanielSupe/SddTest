import { config } from '../../config/index.js';
import { db } from '../../shared/db/index.js';

/**
 * Límite de intentos de acceso fallidos consecutivos, por dirección.
 *
 * Es una hoja del módulo `auth`: no importa a ningún otro servicio, de modo que quien lo necesite
 * pueda usarlo sin arrastrar dependencias.
 */
export const loginAttemptsService = {
  /**
   * Cuánto queda de bloqueo para esa dirección, o `null` si puede intentarlo.
   *
   * Se consulta **antes** de comprobar la contraseña: el spec exige que, superado el límite, el
   * rechazo ocurra aunque la contraseña sea correcta. Comprobarla primero permitiría distinguir
   * una contraseña buena de una mala por el tiempo de respuesta.
   */
  async blockedFor(email: string, now: Date): Promise<number | null> {
    const record = await db.loginAttempt.findUnique({
      where: { email },
      select: { blockedUntil: true },
    });

    if (record?.blockedUntil == null || record.blockedUntil <= now) {
      return null;
    }

    return record.blockedUntil.getTime() - now.getTime();
  },

  /**
   * Anota un fallo. Los intentos cuentan como consecutivos mientras caigan dentro de la ventana
   * configurada; pasada esa ventana, la cuenta empieza de nuevo.
   */
  async recordFailure(email: string, now: Date): Promise<void> {
    const { maxAttempts, windowMs, blockMs } = config.auth.rateLimit;

    const previous = await db.loginAttempt.findUnique({
      where: { email },
      select: { failedAttempts: true, firstFailedAt: true },
    });

    const withinWindow =
      previous !== null && now.getTime() - previous.firstFailedAt.getTime() <= windowMs;

    const failedAttempts = withinWindow ? previous.failedAttempts + 1 : 1;
    const firstFailedAt = withinWindow ? previous.firstFailedAt : now;
    const blockedUntil = failedAttempts >= maxAttempts ? new Date(now.getTime() + blockMs) : null;

    await db.loginAttempt.upsert({
      where: { email },
      update: { failedAttempts, firstFailedAt, blockedUntil },
      create: { email, failedAttempts, firstFailedAt, blockedUntil },
    });
  },

  /** Un acceso correcto borra el historial: el límite es sobre fallos *consecutivos*. */
  async recordSuccess(email: string): Promise<void> {
    await db.loginAttempt.deleteMany({ where: { email } });
  },

  /** Retira las anotaciones que ya no bloquean a nadie ni cuentan para la ventana. */
  async purgeSettled(now: Date): Promise<number> {
    const { windowMs } = config.auth.rateLimit;
    const staleBefore = new Date(now.getTime() - windowMs);

    const { count } = await db.loginAttempt.deleteMany({
      where: {
        firstFailedAt: { lt: staleBefore },
        OR: [{ blockedUntil: null }, { blockedUntil: { lt: now } }],
      },
    });

    return count;
  },
};
