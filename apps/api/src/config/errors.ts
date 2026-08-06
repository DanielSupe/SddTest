import { formatConfigurationReport } from './report.js';

/** Un problema concreto con una variable de entorno, ya listo para imprimirse. */
export interface ConfigurationIssue {
  readonly variable: string;
  readonly message: string;
}

/**
 * Error de configuración. Lo lanza la carga y lo captura el arranque, que imprime el informe y
 * termina el proceso: la aplicación no debe llegar a escuchar con la configuración incompleta.
 */
export class ConfigurationError extends Error {
  readonly issues: readonly ConfigurationIssue[];

  constructor(issues: readonly ConfigurationIssue[]) {
    super(formatConfigurationReport(issues));
    this.name = 'ConfigurationError';
    this.issues = issues;
  }
}
