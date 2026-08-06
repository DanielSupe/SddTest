import { hash, verify, type Algorithm, type Options } from '@node-rs/argon2';

import { type PasswordSection } from '../../config/types.js';

/**
 * `Algorithm.Argon2id`. La biblioteca declara esa enumeración como `const enum`, que
 * `verbatimModuleSyntax` no permite importar como valor, así que se fija aquí su número con
 * nombre propio en lugar de dejarlo suelto en las opciones.
 *
 * Que la elección no se desvíe no depende de esta constante: hay una prueba que comprueba que el
 * valor almacenado empieza por `$argon2id$`.
 */
const ARGON2ID = 2 as Algorithm;

/**
 * Derivación de contraseñas con Argon2id.
 *
 * El valor almacenado va en formato PHC —`$argon2id$v=19$m=...,t=...,p=...$sal$resumen`—, que
 * lleva dentro la sal y los parámetros con los que se calculó. Dos consecuencias que importan:
 *
 * 1. No hace falta guardar la sal en una columna aparte.
 * 2. Endurecer los parámetros en configuración **no invalida** las contraseñas existentes: cada
 *    una se verifica con los suyos, y las nuevas usan los actuales. Se puede subir el coste sin
 *    obligar a nadie a restablecer su contraseña.
 */

export interface PasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(storedHash: string, plainPassword: string): Promise<boolean>;
}

export function createPasswordHasher(password: PasswordSection): PasswordHasher {
  const options: Options = {
    algorithm: ARGON2ID,
    memoryCost: password.argon.memoryKib,
    timeCost: password.argon.iterations,
    parallelism: password.argon.parallelism,
  };

  return {
    hash(plainPassword: string): Promise<string> {
      // La sal la genera la biblioteca, distinta en cada llamada: dos personas con la misma
      // contraseña acaban con valores almacenados diferentes.
      return hash(plainPassword, options);
    },

    async verify(storedHash: string, plainPassword: string): Promise<boolean> {
      try {
        return await verify(storedHash, plainPassword);
      } catch {
        // Un valor almacenado corrupto o con un formato que la biblioteca no reconoce no es una
        // contraseña válida. Se responde que no coincide en lugar de propagar el fallo, para que
        // el camino de acceso siga siendo indistinguible.
        return false;
      }
    },
  };
}
