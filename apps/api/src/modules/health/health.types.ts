/**
 * Estado de salud, tal como se publica.
 *
 * Deliberadamente escueto: `up` o `down` por dependencia, sin mensajes ni categorías. Esta ruta no
 * exige autenticación, así que decir *por qué* falla el calendario sería contarle a cualquiera
 * cómo está configurada la aplicación. El diagnóstico va a las trazas, que solo lee quien opera.
 */

export type DependencyStatus = 'up' | 'down';

/**
 * `ok` cuando todo responde; `degraded` cuando falla algo de lo que la aplicación puede
 * prescindir; `down` cuando falla la base de datos, sin la cual no hay nada que atender.
 */
export type OverallStatus = 'ok' | 'degraded' | 'down';

export interface HealthReport {
  readonly status: OverallStatus;
  readonly dependencies: {
    readonly database: DependencyStatus;
    readonly calendar: DependencyStatus;
  };
}
