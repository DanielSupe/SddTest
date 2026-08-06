import { digestWithKey, generateToken, matchesDigest } from './digest.js';

/**
 * Un secreto recién emitido. El valor se entrega **una sola vez** —a la persona, o al navegador en
 * una cookie— y no se almacena en ninguna parte; lo único que se guarda es el resumen.
 */
export interface IssuedSecret {
  readonly value: string;
  readonly digest: string;
}

/**
 * Emisor de secretos opacos. Sirve igual para el código de registro y para el valor de sesión:
 * son el mismo problema —un valor imprevisible que se entrega una vez y después solo se
 * comprueba— y merecen la misma implementación en lugar de dos parecidas.
 */
export interface SecretIssuer {
  issue(): IssuedSecret;
  digest(value: string): string;
  matches(value: string, storedDigest: string): boolean;
}

export function createSecretIssuer(bytes: number, key: string): SecretIssuer {
  return {
    issue(): IssuedSecret {
      const value = generateToken(bytes);
      return { value, digest: digestWithKey(value, key) };
    },

    digest(value: string): string {
      return digestWithKey(value, key);
    },

    matches(value: string, storedDigest: string): boolean {
      return matchesDigest(digestWithKey(value, key), storedDigest);
    },
  };
}
