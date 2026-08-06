import { emailSchema, type Role } from '@app/contracts';

import { config } from '../../config/index.js';
import { passwordHasher } from '../../shared/crypto/index.js';
import { db, isUniqueViolation } from '../../shared/db/index.js';
import { ConflictError, InvalidInputError } from '../../shared/errors/index.js';

import {
  type CreateUserInput,
  type PublicUser,
  type RoleReconciliation,
  type UserCredentials,
} from './users.types.js';

/**
 * Columnas que forman la vista pública. Al seleccionarlas explícitamente, el valor derivado de la
 * contraseña no llega siquiera a salir de la base de datos: no depende de que alguien se acuerde
 * de quitarlo después.
 */
const PUBLIC_FIELDS = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

const CREDENTIAL_FIELDS = {
  id: true,
  email: true,
  role: true,
  passwordHash: true,
} as const;

export const usersService = {
  /**
   * Crea la cuenta y le asigna su rol. La contraseña se deriva aquí dentro; en claro no viaja a
   * ninguna otra parte.
   */
  async create(input: CreateUserInput): Promise<PublicUser> {
    const email = normalizeEmail(input.email);
    const passwordHash = await passwordHasher.hash(input.password);

    try {
      return await db.user.create({
        data: { email, passwordHash, role: resolveRole(email) },
        select: PUBLIC_FIELDS,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError('Ya existe una cuenta con ese correo.', { cause: error });
      }
      throw error;
    }
  },

  findByEmail(email: string): Promise<PublicUser | null> {
    return db.user.findUnique({ where: { email: normalizeEmail(email) }, select: PUBLIC_FIELDS });
  },

  findById(id: string): Promise<PublicUser | null> {
    return db.user.findUnique({ where: { id }, select: PUBLIC_FIELDS });
  },

  /**
   * Devuelve además el valor derivado de la contraseña. Solo debe usarlo la comprobación de
   * credenciales: cualquier otro consumidor quiere `findByEmail`.
   */
  findCredentials(email: string): Promise<UserCredentials | null> {
    return db.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: CREDENTIAL_FIELDS,
    });
  },

  /** La variante por identificador, para quien ya tiene una sesión resuelta. */
  findCredentialsById(id: string): Promise<UserCredentials | null> {
    return db.user.findUnique({ where: { id }, select: CREDENTIAL_FIELDS });
  },

  /**
   * Sustituye la contraseña. Recibe la nueva en claro y la deriva aquí, por el mismo motivo que
   * `create`: no existe ningún camino por el que se pueda guardar sin derivar.
   *
   * Cerrar las sesiones abiertas no es cosa suya: quien llama decide si las cierra todas —al
   * restablecerla— o todas menos la actual —al cambiarla—.
   */
  async updatePassword(id: string, newPassword: string): Promise<void> {
    await db.user.update({
      where: { id },
      data: { passwordHash: await passwordHasher.hash(newPassword) },
    });
  },

  /**
   * Alinea los roles con lo que declara la configuración. Se ejecuta al arrancar porque la lista
   * de administradores puede haber cambiado entre dos despliegues, y quien sale de ella tiene que
   * dejar de mandar sin perder su cuenta.
   *
   * Las dos operaciones van en una transacción para que no exista un instante en el que nadie sea
   * administrador.
   */
  async reconcileAdminRoles(): Promise<RoleReconciliation> {
    const adminEmails = [...config.access.adminEmails];

    const [promoted, demoted] = await db.$transaction([
      db.user.updateMany({
        where: { email: { in: adminEmails }, role: 'member' },
        data: { role: 'admin' },
      }),
      db.user.updateMany({
        where: { email: { notIn: adminEmails }, role: 'admin' },
        data: { role: 'member' },
      }),
    ]);

    return { promoted: promoted.count, demoted: demoted.count };
  },
};

/**
 * El rol no se elige: se deduce de si la dirección está declarada en la configuración. No hay
 * ninguna operación que ascienda a alguien, y eso es lo que hace que retirar un correo de la lista
 * baste para retirarle el mando.
 */
function resolveRole(email: string): Role {
  return config.access.adminEmails.includes(email) ? 'admin' : 'member';
}

/**
 * Toda dirección se normaliza antes de tocar la base de datos. Sin esto, «Ana@Ejemplo.com» y
 * «ana@ejemplo.com» serían dos cuentas distintas, y una de ellas no coincidiría con su propia
 * autorización ni con la lista de administradores.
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
