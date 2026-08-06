import { describe, expect, it } from 'vitest';

import {
  type AppError,
  ConflictError,
  ExternalServiceError,
  ForbiddenError,
  InvalidCredentialsError,
  InvalidInputError,
  isAppError,
  NotFoundError,
  RateLimitedError,
  UnauthenticatedError,
  type ErrorKind,
} from '../src/shared/errors/index.js';

describe('jerarquía de errores', () => {
  const casos: ReadonlyArray<[AppError, ErrorKind, string]> = [
    [new NotFoundError('la cuenta'), 'not_found', 'NOT_FOUND'],
    [new UnauthenticatedError(), 'unauthenticated', 'SESSION_REQUIRED'],
    [new InvalidCredentialsError(), 'unauthenticated', 'INVALID_CREDENTIALS'],
    [new ForbiddenError(), 'forbidden', 'FORBIDDEN'],
    [new InvalidInputError([]), 'invalid_input', 'INVALID_INPUT'],
    [new ConflictError('ya existe'), 'conflict', 'CONFLICT'],
    [new RateLimitedError(1000), 'rate_limited', 'RATE_LIMITED'],
    [new ExternalServiceError('calendario'), 'unavailable', 'SERVICE_UNAVAILABLE'],
  ];

  it.each(casos)('%s declara su categoría y su código', (error, kind, code) => {
    expect(error.kind).toBe(kind);
    expect(error.code).toBe(code);
    expect(error).toBeInstanceOf(Error);
    expect(isAppError(error)).toBe(true);
  });

  it('no considera error de aplicación a lo que no lo es', () => {
    expect(isAppError(new Error('cualquiera'))).toBe(false);
    expect(isAppError('texto')).toBe(false);
    expect(isAppError(null)).toBe(false);
  });

  it('conserva la causa sin dejarla asomar en el mensaje', () => {
    const causa = new Error('connect ECONNREFUSED 10.0.0.7:5432');
    const error = new ExternalServiceError('calendario', { cause: causa });

    expect(error.cause).toBe(causa);
    expect(error.message).not.toContain('ECONNREFUSED');
    expect(error.message).not.toContain('10.0.0.7');
  });

  it('transporta los detalles solo en los errores de validación', () => {
    const error = new InvalidInputError([{ path: 'email', message: 'no es una dirección válida' }]);

    expect(error.details).toEqual([{ path: 'email', message: 'no es una dirección válida' }]);
  });

  it('lleva el margen de espera en el error de límite excedido', () => {
    expect(new RateLimitedError(900_000).retryAfterMs).toBe(900_000);
  });
});

describe('rechazos de credenciales indistinguibles', () => {
  it('produce la misma salida sea cual sea la causa', () => {
    const cuentaInexistente = new InvalidCredentialsError();
    const contrasenaIncorrecta = new InvalidCredentialsError({
      cause: new Error('hash mismatch for user 42'),
    });
    const accesoRevocado = new InvalidCredentialsError({ cause: new Error('grant revoked') });

    for (const error of [contrasenaIncorrecta, accesoRevocado]) {
      expect(error.message).toBe(cuentaInexistente.message);
      expect(error.code).toBe(cuentaInexistente.code);
      expect(error.kind).toBe(cuentaInexistente.kind);
    }
  });

  it('no filtra la causa en el mensaje', () => {
    const error = new InvalidCredentialsError({ cause: new Error('hash mismatch for user 42') });

    expect(error.message).not.toContain('hash');
    expect(error.message).not.toContain('42');
  });
});
