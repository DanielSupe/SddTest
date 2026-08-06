/**
 * Variables cuyo valor no debe aparecer jamás en un mensaje de error, en una traza ni en ninguna
 * otra salida. Es la única lista: el informe de configuración —y cualquier volcado futuro— se
 * apoya en ella en lugar de decidirlo por su cuenta.
 */
const SECRET_VARIABLES: ReadonlySet<string> = new Set([
  'DATABASE_URL',
  'AUTH_TOKEN_PEPPER',
  'CALENDAR_SERVICE_ACCOUNT_KEY',
]);

const REDACTED_MESSAGE =
  'el valor suministrado no es válido; se omite del informe por tratarse de un secreto';

/**
 * Por debajo de esta longitud, un valor corto («5», «abc») aparece por casualidad dentro de
 * mensajes legítimos y la comprobación daría falsos positivos. Un secreto real siempre la supera.
 */
const MIN_LENGTH_FOR_LEAK_CHECK = 8;

export function isSecretVariable(name: string): boolean {
  return SECRET_VARIABLES.has(name);
}

/**
 * Última barrera antes de imprimir: si el mensaje de una variable secreta contuviera su valor, se
 * sustituye entero. Los mensajes del esquema están escritos para no incluirlo, así que esto solo
 * actúa si alguien introduce uno que sí lo haga.
 */
export function safeIssueMessage(
  variable: string,
  message: string,
  rawValue: string | undefined,
): string {
  if (!isSecretVariable(variable) || rawValue === undefined) {
    return message;
  }
  if (rawValue.length < MIN_LENGTH_FOR_LEAK_CHECK) {
    return message;
  }
  return message.includes(rawValue) ? REDACTED_MESSAGE : message;
}
