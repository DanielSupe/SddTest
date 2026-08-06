import { type ConfigurationIssue } from './errors.js';

const HEADER = 'La configuración de la API no es válida. Revisa estas variables de entorno:';

const FOOTER =
  'Todas las claves reconocidas, con su explicación y un valor de ejemplo, están en ' +
  'apps/api/.env.example.';

/**
 * Un único informe con todos los problemas. El arranque no debe descubrirlos de uno en uno: quien
 * despliega tiene que poder corregirlos en una sola pasada.
 */
export function formatConfigurationReport(issues: readonly ConfigurationIssue[]): string {
  const lines = issues.map((issue) => `  · ${issue.variable}: ${issue.message}`);
  return [HEADER, '', ...lines, '', FOOTER].join('\n');
}
