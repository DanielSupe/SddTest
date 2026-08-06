import { type Role } from '@app/contracts';

/**
 * Lo que la API promete devolver.
 *
 * Está declarado aquí y no en `@app/contracts` porque hoy las formas de respuesta viven en los
 * módulos de la API. Cuando se estabilicen conviene subirlas al paquete compartido: entonces un
 * cambio en el servidor rompería la compilación del frontend, que es exactamente lo que se quiere.
 */

export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
  readonly createdAt: string;
}

export interface AccessEntry {
  readonly id: string | null;
  readonly email: string;
  readonly status: 'active' | 'revoked';
  readonly account: { readonly role: Role; readonly createdAt: string } | null;
  readonly hasPendingCode: boolean;
  readonly managedFromConfig: boolean;
  readonly createdAt: string;
  readonly revokedAt: string | null;
}

export interface IssuedCode {
  readonly email: string;
  readonly code: string;
  readonly expiresAt: string;
}
