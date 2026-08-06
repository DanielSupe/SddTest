import { type Server } from 'node:http';

import { createApp } from './app.js';
import { config } from './config/index.js';
import { accessService } from './modules/access/access.service.js';
import { loginAttemptsService } from './modules/auth/login-attempts.service.js';
import { sessionsService } from './modules/auth/sessions.service.js';
import { healthService } from './modules/health/health.service.js';
import { usersService } from './modules/users/users.service.js';
import { checkDatabase, disconnectDatabase } from './shared/db/index.js';
import { logger } from './shared/logger/index.js';

/**
 * Arranque de la API.
 *
 * Importar `./config` ya valida el entorno: si falta algo, el proceso termina con su informe antes
 * de que este archivo llegue a ejecutarse. Por eso la configuración es lo primero que se importa.
 *
 * Después, el orden importa: sin base de datos no se puede reconciliar nada, y no se escucha hasta
 * que todo lo imprescindible está listo. El calendario es la excepción declarada: su fallo se
 * registra y se sigue, porque las funciones de acceso y administración no dependen de él.
 */

const EXIT_FAILURE = 1;
const EXIT_SUCCESS = 0;

const TERMINATION_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

async function main(): Promise<void> {
  logger.info(
    { name: config.app.name, environment: config.app.environment },
    'iniciando la aplicación',
  );

  await ensureDatabaseIsReachable();
  await prepareAdministrators();
  await reportCalendar();
  await purgeStaleRecords();

  const server = createApp().listen(config.http.port, config.http.host, () => {
    logger.info({ host: config.http.host, port: config.http.port }, 'escuchando peticiones');
  });

  installShutdownHandlers(server);
}

/**
 * Sin base de datos no hay nada que atender, así que aquí sí se aborta. Es preferible a arrancar y
 * responder errores a todo el mundo: quien orqueste el despliegue reintentará, y el motivo queda
 * escrito.
 */
async function ensureDatabaseIsReachable(): Promise<void> {
  const status = await checkDatabase();

  if (!status.ok) {
    throw new Error(`no se puede conectar con la base de datos: ${status.reason}`);
  }

  logger.info('base de datos disponible');
}

/**
 * Alinea la base con lo que declara la configuración: quien haya entrado en la lista de
 * administradores manda, quien haya salido deja de mandar, y todos tienen su autorización.
 */
async function prepareAdministrators(): Promise<void> {
  const roles = await usersService.reconcileAdminRoles();
  const seeded = await accessService.ensureSeededGrants();

  logger.info(
    { promoted: roles.promoted, demoted: roles.demoted, declared: seeded },
    'administradores reconciliados',
  );

  await warnAboutUnclaimedAdmins();
}

/**
 * Una dirección declarada como administradora puede registrarse sin código, porque no hay nadie
 * que pueda autorizarla. La contrapartida es que, hasta que lo haga, cualquiera que conozca esa
 * dirección podría reclamar la cuenta.
 *
 * El aviso existe para que esa ventana no pase inadvertida: quien despliega ve en el arranque que
 * está abierta y sabe que lo primero que toca es cerrarla registrándose.
 */
async function warnAboutUnclaimedAdmins(): Promise<void> {
  const pending: string[] = [];

  for (const email of config.access.adminEmails) {
    if ((await usersService.findByEmail(email)) === null) {
      pending.push(email);
    }
  }

  if (pending.length > 0) {
    logger.warn(
      { emails: pending },
      'hay administradores declarados sin cuenta: cualquiera que conozca esas direcciones puede ' +
        'reclamarlas registrándose sin código. Regístrate cuanto antes.',
    );
  }
}

/**
 * Un calendario inaccesible no impide arrancar: se anota como advertencia y queda reflejado en el
 * estado de salud. Casi todo lo que hace la aplicación —entrar, autorizar, revocar— sigue
 * funcionando sin él.
 */
async function reportCalendar(): Promise<void> {
  if (!config.features.calendarStartupCheck) {
    logger.info('comprobación del calendario desactivada por configuración');
    return;
  }

  if (await healthService.checkCalendarNow()) {
    logger.info('calendario accesible');
  }
  // El motivo del fallo lo registra el propio servicio, con su categoría.
}

/**
 * Retira lo que ya no sirve: sesiones y códigos caducados, y bloqueos por intentos fallidos que
 * han cumplido su tiempo.
 *
 * Se hace al arrancar porque no hay tareas programadas y no merece la pena introducirlas para
 * esto. La consecuencia asumida es que una instancia que no se reinicia nunca acumula filas
 * inservibles; con este volumen, no es un problema.
 */
async function purgeStaleRecords(): Promise<void> {
  const now = new Date();

  const [sessions, codes, attempts] = await Promise.all([
    sessionsService.purgeExpired(now),
    accessService.purgeUsableCodes(now),
    loginAttemptsService.purgeSettled(now),
  ]);

  if (sessions + codes + attempts > 0) {
    logger.info({ sessions, codes, attempts }, 'retirados los registros caducados');
  }
}

/**
 * Cierre ordenado: se deja de aceptar conexiones, se espera a que terminen las peticiones en curso
 * y se suelta la base de datos. Si tardan más de lo permitido, se corta: una terminación lenta
 * acaba convertida en una muerte súbita por quien orquesta el despliegue, y así al menos queda
 * escrito qué pasó.
 */
function installShutdownHandlers(server: Server): void {
  let closing = false;

  const shutdown = (signal: string): void => {
    if (closing) {
      return;
    }
    closing = true;

    logger.info({ signal }, 'cerrando la aplicación');

    const forceExit = setTimeout(() => {
      logger.error(
        { timeoutMs: config.app.shutdownTimeoutMs },
        'las peticiones en curso no han terminado a tiempo: se corta',
      );
      process.exit(EXIT_FAILURE);
    }, config.app.shutdownTimeoutMs);

    // Que este temporizador no sea motivo para mantener el proceso vivo.
    forceExit.unref();

    server.close(() => {
      void disconnectDatabase()
        .then(() => {
          logger.info('cerrado');
          process.exit(EXIT_SUCCESS);
        })
        .catch((error: unknown) => {
          logger.error({ err: error }, 'fallo al soltar la base de datos');
          process.exit(EXIT_FAILURE);
        });
    });
  };

  for (const signal of TERMINATION_SIGNALS) {
    process.on(signal, () => {
      shutdown(signal);
    });
  }

  // Un fallo que nadie ha recogido deja el proceso en un estado que no controlamos. Se registra y
  // se termina, en lugar de seguir sirviendo peticiones desde ahí.
  process.on('unhandledRejection', (reason: unknown) => {
    logger.fatal({ err: reason }, 'promesa rechazada sin recoger');
    process.exit(EXIT_FAILURE);
  });

  process.on('uncaughtException', (error: Error) => {
    logger.fatal({ err: error }, 'excepción no capturada');
    process.exit(EXIT_FAILURE);
  });
}

main().catch((error: unknown) => {
  logger.fatal({ err: error }, 'el arranque ha fallado');
  process.exit(EXIT_FAILURE);
});
