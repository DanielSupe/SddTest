import { type Role } from '@app/contracts';

export type AccessStatus = 'active' | 'revoked';

/**
 * Una fila de la relación de accesos, tal como la ve un administrador.
 *
 * No lleva el código ni nada derivado de él: solo si hay uno pendiente. El valor del código se
 * muestra una única vez, en el momento de emitirlo, y después no existe forma de recuperarlo.
 */
export interface AccessEntry {
  /** Vacío en las direcciones que aún no tienen fila propia por venir de la configuración. */
  readonly id: string | null;
  readonly email: string;
  readonly status: AccessStatus;
  /** Si esa dirección ya creó su cuenta, y con qué rol. */
  readonly account: { readonly role: Role; readonly createdAt: Date } | null;
  readonly hasPendingCode: boolean;
  /**
   * Las direcciones declaradas en la configuración no se administran desde aquí: no se pueden
   * revocar, y desaparecen de la lista de administradores editando el entorno.
   */
  readonly managedFromConfig: boolean;
  readonly createdAt: Date;
  readonly revokedAt: Date | null;
}

/**
 * Lo que se devuelve al autorizar o al emitir un código nuevo. El `code` viaja **una sola vez**:
 * de él solo se guarda un resumen con clave, así que no hay manera de volver a mostrarlo.
 */
export interface IssuedAccessCode {
  readonly email: string;
  readonly code: string;
  readonly expiresAt: Date;
}

/** Lo que obtiene quien canjea un código correctamente. */
export interface ConsumedCode {
  readonly grantId: string;
  readonly email: string;
}
