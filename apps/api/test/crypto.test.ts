import { describe, expect, it } from 'vitest';

import {
  digestWithKey,
  generateToken,
  matchesDigest,
  SESSION_TOKEN_BYTES,
} from '../src/shared/crypto/digest.js';
import { createSecretIssuer } from '../src/shared/crypto/issuer.js';
import { createPasswordHasher } from '../src/shared/crypto/password.js';

/** Coste mínimo: estas pruebas comprueban propiedades, no lo lenta que es la derivación. */
const CHEAP_PARAMS = {
  minLength: 12,
  argon: { memoryKib: 8, iterations: 1, parallelism: 1 },
};

const PEPPER = 'secreto-de-servidor-para-estas-pruebas';
const OTRO_PEPPER = 'un-secreto-de-servidor-completamente-distinto';

describe('contraseñas', () => {
  const hasher = createPasswordHasher(CHEAP_PARAMS);

  it('produce valores distintos para la misma contraseña', async () => {
    const primera = await hasher.hash('la-misma-contraseña');
    const segunda = await hasher.hash('la-misma-contraseña');

    expect(primera).not.toBe(segunda);
  });

  it('nunca deja la contraseña legible en el valor almacenado', async () => {
    const almacenado = await hasher.hash('correcta-caballo-batería-grapa');

    expect(almacenado).not.toContain('correcta');
    expect(almacenado).toMatch(/^\$argon2id\$/);
  });

  it('acepta la contraseña correcta y rechaza la incorrecta', async () => {
    const almacenado = await hasher.hash('la-buena');

    expect(await hasher.verify(almacenado, 'la-buena')).toBe(true);
    expect(await hasher.verify(almacenado, 'la-mala')).toBe(false);
    expect(await hasher.verify(almacenado, 'la-buena ')).toBe(false);
  });

  it('rechaza sin lanzar cuando el valor almacenado está corrupto', async () => {
    expect(await hasher.verify('esto-no-es-un-hash', 'cualquiera')).toBe(false);
    expect(await hasher.verify('', 'cualquiera')).toBe(false);
  });

  it('sigue verificando contraseñas creadas con parámetros más flojos', async () => {
    // Es la propiedad que permite endurecer el coste sin obligar a nadie a restablecerla: los
    // parámetros viajan dentro del valor almacenado.
    const almacenadoConCosteBajo = await hasher.hash('la-de-siempre');

    const masDuro = createPasswordHasher({
      minLength: 12,
      argon: { memoryKib: 64, iterations: 2, parallelism: 1 },
    });

    expect(await masDuro.verify(almacenadoConCosteBajo, 'la-de-siempre')).toBe(true);
  });
});

describe('resúmenes con clave', () => {
  it('devuelve siempre el mismo resumen para el mismo valor y la misma clave', () => {
    expect(digestWithKey('valor', PEPPER)).toBe(digestWithKey('valor', PEPPER));
  });

  it('devuelve un resumen distinto con otra clave de servidor', () => {
    // Esto es lo que hace que una filtración del almacén no baste para probar candidatos, y
    // también por qué rotar el secreto invalida todo lo emitido.
    expect(digestWithKey('valor', PEPPER)).not.toBe(digestWithKey('valor', OTRO_PEPPER));
  });

  it('no deja el valor original dentro del resumen', () => {
    expect(digestWithKey('valor-reconocible', PEPPER)).not.toContain('valor-reconocible');
  });

  it('compara en tiempo constante y tolera longitudes distintas', () => {
    const resumen = digestWithKey('valor', PEPPER);

    expect(matchesDigest(resumen, resumen)).toBe(true);
    expect(matchesDigest(resumen, digestWithKey('otro', PEPPER))).toBe(false);
    expect(matchesDigest(resumen, 'corto')).toBe(false);
    expect(matchesDigest('', '')).toBe(true);
  });
});

describe('emisión de secretos', () => {
  it('entrega un valor y guarda solo su resumen', () => {
    const emisor = createSecretIssuer(24, PEPPER);
    const emitido = emisor.issue();

    expect(emitido.value).not.toBe(emitido.digest);
    expect(emitido.digest).toBe(emisor.digest(emitido.value));
  });

  it('no repite dos valores', () => {
    const emisor = createSecretIssuer(24, PEPPER);
    const valores = new Set(Array.from({ length: 100 }, () => emisor.issue().value));

    expect(valores.size).toBe(100);
  });

  it('reconoce el valor correcto y rechaza uno alterado', () => {
    const emisor = createSecretIssuer(24, PEPPER);
    const { value, digest } = emisor.issue();

    expect(emisor.matches(value, digest)).toBe(true);
    expect(emisor.matches(`${value.slice(0, -1)}x`, digest)).toBe(false);
    expect(emisor.matches(value.slice(0, -1), digest)).toBe(false);
  });

  it('no reconoce un valor emitido con otra clave de servidor', () => {
    const original = createSecretIssuer(24, PEPPER);
    const traslaRotacion = createSecretIssuer(24, OTRO_PEPPER);
    const { value, digest } = original.issue();

    expect(traslaRotacion.matches(value, digest)).toBe(false);
  });

  it('emite valores de sesión de 256 bits', () => {
    expect(SESSION_TOKEN_BYTES).toBe(32);
    expect(Buffer.from(generateToken(SESSION_TOKEN_BYTES), 'base64url')).toHaveLength(32);
  });
});
