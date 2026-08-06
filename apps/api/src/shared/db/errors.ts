/**
 * Códigos de error de Prisma que la lógica necesita distinguir.
 *
 * Viven aquí y no repartidos por los servicios para que el conocimiento de que «P2002 significa
 * restricción de unicidad» esté en un solo sitio, y para que un servicio pregunte por el hecho
 * —¿ya existía?— en lugar de por el código.
 *
 * @see https://www.prisma.io/docs/orm/reference/error-reference
 */

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';
const RECORD_NOT_FOUND = 'P2025';

function hasCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

/** La fila chocó con una restricción de unicidad: ya había otra con ese valor. */
export function isUniqueViolation(error: unknown): boolean {
  return hasCode(error, UNIQUE_CONSTRAINT_VIOLATION);
}

/** La operación esperaba encontrar una fila y no existía. */
export function isRecordNotFound(error: unknown): boolean {
  return hasCode(error, RECORD_NOT_FOUND);
}
