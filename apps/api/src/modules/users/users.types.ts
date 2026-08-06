import { type Role } from '@app/contracts';

/**
 * La forma pública de una persona: lo único que puede salir del módulo hacia una respuesta HTTP.
 * No incluye ningún dato derivado de su contraseña, y no se construye a mano en ningún sitio —el
 * servicio la obtiene seleccionando exactamente estas columnas—, de modo que no hay forma de
 * filtrar un campo por descuido.
 */
export interface PublicUser {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
  readonly createdAt: Date;
}

/**
 * La forma que necesita quien comprueba una contraseña, y **solo** quien comprueba una contraseña.
 * Lleva el valor derivado, así que no debe alcanzar nunca una respuesta ni una traza.
 */
export interface UserCredentials {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
  readonly passwordHash: string;
}

/**
 * La contraseña entra en claro y se deriva dentro del módulo. Es deliberado: si el servicio
 * aceptara un valor ya derivado, existiría un camino por el que alguien pudiera guardar una
 * contraseña sin derivar.
 */
export interface CreateUserInput {
  readonly email: string;
  readonly password: string;
}

export interface RoleReconciliation {
  readonly promoted: number;
  readonly demoted: number;
}
