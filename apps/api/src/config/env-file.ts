/**
 * Nombre del archivo de entorno local, relativo al directorio desde el que se ejecuta la
 * aplicación. Es una convención del proyecto, no un valor de entorno: si viniera del entorno,
 * haría falta leer el entorno para saber cómo leer el entorno.
 */
const LOCAL_ENV_FILE = '.env';

/**
 * Carga `apps/api/.env` si existe. En desarrollo es la fuente de la configuración; en despliegue
 * no hay archivo y las variables las aporta la plataforma, así que su ausencia es normal y no
 * interrumpe el arranque. Cualquier otro fallo de lectura sí se propaga.
 */
export function loadLocalEnvFile(): void {
  try {
    process.loadEnvFile(LOCAL_ENV_FILE);
  } catch (error) {
    if (isFileNotFound(error)) {
      return;
    }
    throw error;
  }
}

function isFileNotFound(error: unknown): boolean {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT';
}
