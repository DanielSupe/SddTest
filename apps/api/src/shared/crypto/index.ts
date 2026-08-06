import { config } from '../../config/index.js';

import { SESSION_TOKEN_BYTES } from './digest.js';
import { createSecretIssuer } from './issuer.js';
import { createPasswordHasher } from './password.js';

/** Derivación y verificación de contraseñas, con los parámetros de coste de la configuración. */
export const passwordHasher = createPasswordHasher(config.auth.password);

/**
 * Códigos de registro. Su longitud es configurable porque es una persona quien los maneja: más
 * bytes es más seguro y más incómodo de transmitir.
 */
export const registrationCodes = createSecretIssuer(
  config.auth.registrationCode.bytes,
  config.auth.tokenPepper,
);

/**
 * Valores de sesión. Su longitud NO es configurable: los 256 bits los fija el diseño y nadie
 * debería poder bajarlos desde una variable de entorno.
 */
export const sessionTokens = createSecretIssuer(SESSION_TOKEN_BYTES, config.auth.tokenPepper);

export { SESSION_TOKEN_BYTES, digestWithKey, generateToken, matchesDigest } from './digest.js';
export { createSecretIssuer, type IssuedSecret, type SecretIssuer } from './issuer.js';
export { createPasswordHasher, type PasswordHasher } from './password.js';
