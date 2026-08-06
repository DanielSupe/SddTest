import { emailSchema } from '@app/contracts';

import { config } from '../../config/index.js';
import { passwordHasher } from '../../shared/crypto/index.js';
import {
  ConflictError,
  InvalidCredentialsError,
  InvalidInputError,
  RateLimitedError,
} from '../../shared/errors/index.js';
import { accessService } from '../access/access.service.js';
import { usersService } from '../users/users.service.js';

import {
  type AuthenticatedSession,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from './auth.types.js';
import { loginAttemptsService } from './login-attempts.service.js';
import { sessionsService } from './sessions.service.js';

export const authService = {
  /**
   * Crea la cuenta y deja a la persona autenticada.
   *
   * Hay dos caminos. Una dirección declarada como administradora en la configuración se registra
   * **sin código**: no hay nadie que pueda autorizarla, y su autorización es la configuración
   * misma. El resto canjea el código que le entregó un administrador.
   *
   * En el camino con código, el código se consume **antes** de comprobar si esa dirección ya tiene
   * cuenta. Es deliberado: comprobarlo antes convertiría el formulario en un oráculo —quien no
   * tuviera código sabría igualmente qué direcciones ya se registraron—. El precio es que un
   * segundo intento con una dirección ya registrada gasta el código; el administrador emite otro.
   */
  async register(input: RegisterInput): Promise<AuthenticatedSession> {
    assertPasswordPolicy(input.password);

    const email = emailSchema.safeParse(input.email);
    if (!email.success) {
      throw new InvalidCredentialsError();
    }

    const consumed = isDeclaredAdmin(email.data)
      ? { email: email.data }
      : await accessService.consumeCode(email.data, input.code ?? '');

    if (consumed === null) {
      throw new InvalidCredentialsError();
    }

    return issueAccountFor(consumed.email, input.password, isDeclaredAdmin(email.data));
  },

  /**
   * Acceso con correo y contraseña.
   *
   * Los tres motivos de rechazo —no hay cuenta, la contraseña no coincide, el acceso está
   * revocado— producen exactamente el mismo error. Cuando no hay cuenta se deriva igualmente una
   * contraseña contra un valor de relleno: sin eso, la respuesta llegaría antes y el tiempo
   * revelaría qué direcciones existen.
   */
  async login(input: LoginInput): Promise<AuthenticatedSession> {
    const now = new Date();
    const email = emailSchema.safeParse(input.email);

    if (!email.success) {
      throw new InvalidCredentialsError();
    }

    const blockedForMs = await loginAttemptsService.blockedFor(email.data, now);
    if (blockedForMs !== null) {
      throw new RateLimitedError(blockedForMs);
    }

    const credentials = await usersService.findCredentials(email.data);

    if (credentials === null) {
      await equalizeVerificationTime(input.password);
      return failLogin(email.data, now);
    }

    const passwordMatches = await passwordHasher.verify(credentials.passwordHash, input.password);
    if (!passwordMatches) {
      return failLogin(email.data, now);
    }

    if (!(await accessService.isAuthorized(email.data))) {
      return failLogin(email.data, now);
    }

    await loginAttemptsService.recordSuccess(email.data);

    const user = await usersService.findById(credentials.id);
    if (user === null) {
      throw new InvalidCredentialsError();
    }

    return { user, session: await sessionsService.issue(user.id, now) };
  },

  /**
   * Restablece la contraseña canjeando un código. Cierra **todas** las sesiones: quien conociera
   * la contraseña anterior pierde el acceso, que es justo el motivo por el que se restablece.
   */
  async resetPassword(input: ResetPasswordInput): Promise<void> {
    assertPasswordPolicy(input.newPassword);

    const consumed = await accessService.consumeCode(input.email, input.code);
    if (consumed === null) {
      throw new InvalidCredentialsError();
    }

    const user = await usersService.findByEmail(consumed.email);
    if (user === null) {
      // Autorizada pero sin cuenta: lo que corresponde es registrarse, no restablecer. El rechazo
      // es el mismo para no distinguir un caso del otro.
      throw new InvalidCredentialsError();
    }

    await usersService.updatePassword(user.id, input.newPassword);
    await sessionsService.revokeAllForUser(user.id);

    // Un restablecimiento correcto también levanta el bloqueo por intentos fallidos: la persona ha
    // demostrado con el código que es quien dice ser.
    await loginAttemptsService.recordSuccess(consumed.email);
  },

  /**
   * Cambio de contraseña por la propia persona. Conserva la sesión desde la que se pide y cierra
   * las demás.
   */
  async changePassword(input: ChangePasswordInput): Promise<void> {
    assertPasswordPolicy(input.newPassword);

    const credentials = await usersService.findCredentialsById(input.userId);
    if (credentials === null) {
      throw new InvalidCredentialsError();
    }

    const matches = await passwordHasher.verify(credentials.passwordHash, input.currentPassword);
    if (!matches) {
      throw new InvalidCredentialsError();
    }

    await usersService.updatePassword(credentials.id, input.newPassword);
    await sessionsService.revokeAllForUserExcept(credentials.id, input.sessionId);
  },

  async logout(sessionId: string): Promise<void> {
    await sessionsService.revoke(sessionId);
  },
};

/** La configuración es la autorización de estas direcciones: nadie más puede concedérsela. */
function isDeclaredAdmin(email: string): boolean {
  return config.access.adminEmails.includes(email);
}

/**
 * Crea la cuenta y abre su sesión.
 *
 * Que la dirección ya tenga cuenta se responde distinto según el camino. Quien llegó con un código
 * ha demostrado su autorización, y merece saber que ya existe. Quien se registra sin código —una
 * dirección declarada— no ha demostrado nada, así que recibe el rechazo genérico: de lo contrario,
 * probar el formulario revelaría qué direcciones son administradoras.
 */
async function issueAccountFor(
  email: string,
  password: string,
  withoutCode: boolean,
): Promise<AuthenticatedSession> {
  try {
    const user = await usersService.create({ email, password });
    return { user, session: await sessionsService.issue(user.id, new Date()) };
  } catch (error) {
    if (withoutCode && error instanceof ConflictError) {
      throw new InvalidCredentialsError({ cause: error });
    }
    throw error;
  }
}

/**
 * La longitud mínima se comprueba en el servicio y no solo en el borde, para que la garantía sea
 * de la operación y no del camino por el que se llega a ella.
 */
function assertPasswordPolicy(password: string): void {
  const { minLength } = config.auth.password;

  if (password.length < minLength) {
    throw new InvalidInputError([
      { path: 'password', message: `debe tener al menos ${minLength} caracteres` },
    ]);
  }
}

async function failLogin(email: string, now: Date): Promise<never> {
  await loginAttemptsService.recordFailure(email, now);
  throw new InvalidCredentialsError();
}

/**
 * Valor de relleno contra el que se deriva cuando la dirección no tiene cuenta, para que ese
 * camino tarde lo mismo que el de una contraseña equivocada. Se calcula una sola vez, la primera
 * que hace falta.
 */
let fillerHash: string | null = null;

async function equalizeVerificationTime(password: string): Promise<void> {
  fillerHash ??= await passwordHasher.hash('valor-de-relleno-que-nadie-usa-como-contraseña');
  await passwordHasher.verify(fillerHash, password);
}
