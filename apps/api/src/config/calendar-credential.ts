import { createPrivateKey } from 'node:crypto';

import { emailSchema } from '@app/contracts';
import { z } from 'zod';

/** La parte de la credencial de la cuenta de servicio que la aplicación necesita. */
export interface CalendarServiceAccount {
  readonly clientEmail: string;
  readonly privateKey: string;
}

/**
 * La credencial no pudo interpretarse. El mensaje explica en qué paso falló y nunca reproduce su
 * contenido: quien vea el registro de arranque no debe poder reconstruir la clave.
 */
export class UnreadableCredentialError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnreadableCredentialError';
  }
}

const serviceAccountSchema = z.object({
  client_email: emailSchema,
  private_key: z.string().min(1),
});

const JSON_OBJECT_PREFIX = '{';

/**
 * Interpreta la clave descargada de Google. Se admite el JSON tal cual o su codificación en
 * base64, porque varias plataformas de despliegue no aceptan saltos de línea en una variable de
 * entorno y la clave privada los lleva.
 *
 * La comprobación llega hasta el final: no basta con que el JSON sea válido, la clave privada
 * tiene que ser una clave que `node:crypto` sepa cargar. Un error aquí es preferible al primer
 * intento de hablar con el calendario.
 */
export function parseServiceAccountKey(raw: string): CalendarServiceAccount {
  const document = decodeToJsonText(raw.trim());
  const parsed = parseJson(document);
  const credential = serviceAccountSchema.safeParse(parsed);

  if (!credential.success) {
    const fields = credential.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new UnreadableCredentialError(
      `es un JSON válido pero no una credencial de cuenta de servicio: revisa ${fields}`,
    );
  }

  return Object.freeze({
    clientEmail: credential.data.client_email,
    privateKey: readPrivateKey(credential.data.private_key),
  });
}

function decodeToJsonText(raw: string): string {
  if (raw.startsWith(JSON_OBJECT_PREFIX)) {
    return raw;
  }

  const decoded = Buffer.from(raw, 'base64').toString('utf8').trim();
  if (decoded.startsWith(JSON_OBJECT_PREFIX)) {
    return decoded;
  }

  throw new UnreadableCredentialError(
    'no es el JSON de la cuenta de servicio ni su codificación en base64',
  );
}

function parseJson(document: string): unknown {
  try {
    return JSON.parse(document);
  } catch {
    throw new UnreadableCredentialError('no contiene un JSON interpretable');
  }
}

/**
 * En un archivo de entorno la clave viaja con los saltos de línea escapados; `createPrivateKey`
 * los necesita reales.
 */
function readPrivateKey(privateKey: string): string {
  const restored = privateKey.replace(/\\n/g, '\n');

  try {
    createPrivateKey(restored);
  } catch {
    throw new UnreadableCredentialError(
      'su campo private_key no es una clave privada que se pueda cargar',
    );
  }

  return restored;
}
