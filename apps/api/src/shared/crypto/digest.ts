import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Resúmenes con clave para los valores que viajan al exterior: el de la cookie de sesión y el
 * código de registro.
 *
 * Se usa HMAC-SHA256 con un secreto de servidor y no un SHA-256 a secas. La diferencia importa
 * cuando alguien consigue leer la base de datos: sin la clave, que nunca sale del proceso, no
 * puede probar candidatos contra los resúmenes almacenados. Con un resumen sin clave le bastaría
 * conocer el algoritmo.
 *
 * Consecuencia asumida: cambiar el secreto invalida de golpe todas las sesiones y todos los
 * códigos pendientes.
 */

const DIGEST_ALGORITHM = 'sha256';

/** Codificación de todo lo que viaja en una URL, una cookie o un formulario. */
const ENCODING = 'base64url';

/** 256 bits para el valor de sesión. Lo fija el diseño, no depende del entorno. */
export const SESSION_TOKEN_BYTES = 32;

export function digestWithKey(value: string, key: string): string {
  return createHmac(DIGEST_ALGORITHM, key).update(value, 'utf8').digest(ENCODING);
}

/** Un valor aleatorio, imprevisible, listo para entregarse. */
export function generateToken(bytes: number): string {
  return randomBytes(bytes).toString(ENCODING);
}

/**
 * Comparación en tiempo constante. Con la comparación normal, el tiempo que tarda en devolver
 * `false` depende de cuántos caracteres coincidían, y eso permite ir adivinando un resumen
 * carácter a carácter.
 */
export function matchesDigest(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');

  // `timingSafeEqual` exige la misma longitud. Devolver `false` aquí no filtra nada útil: la
  // longitud del resumen es fija y conocida, no es un secreto.
  if (left.length !== right.length) {
    return false;
  }

  return timingSafeEqual(left, right);
}
