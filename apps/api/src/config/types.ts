import { type CalendarServiceAccount } from './calendar-credential.js';
import { type ENVIRONMENTS, type LOG_LEVELS, type SAME_SITE_POLICIES } from './constants.js';

export type Environment = (typeof ENVIRONMENTS)[number];
export type LogLevel = (typeof LOG_LEVELS)[number];
export type SameSitePolicy = (typeof SAME_SITE_POLICIES)[number];

export interface AppSection {
  readonly name: string;
  /** Solo para identificar la instancia en las trazas: el código no ramifica según este valor. */
  readonly environment: Environment;
  readonly shutdownTimeoutMs: number;
}

export interface HttpSection {
  readonly host: string;
  readonly port: number;
  readonly allowedOrigins: readonly string[];
  readonly trustProxy: boolean;
  readonly bodyLimitBytes: number;
  /** Límite por origen de la petición, distinto del de intentos fallidos por dirección. */
  readonly rateLimit: {
    readonly windowMs: number;
    readonly maxRequests: number;
  };
}

export interface DatabaseSection {
  readonly url: string;
  readonly healthcheckTimeoutMs: number;
}

export interface PasswordSection {
  readonly minLength: number;
  readonly argon: {
    readonly memoryKib: number;
    readonly iterations: number;
    readonly parallelism: number;
  };
}

export interface SessionCookieSection {
  readonly name: string;
  /** `null` significa el dominio del propio servidor. */
  readonly domain: string | null;
  readonly path: string;
  readonly sameSite: SameSitePolicy;
  readonly secure: boolean;
}

export interface SessionSection {
  readonly ttlMs: number;
  readonly cookie: SessionCookieSection;
}

export interface RegistrationCodeSection {
  readonly ttlMs: number;
  readonly bytes: number;
}

export interface RateLimitSection {
  readonly maxAttempts: number;
  readonly windowMs: number;
  readonly blockMs: number;
}

export interface AuthSection {
  /** Secreto de servidor con el que se calculan los resúmenes de sesiones y códigos. */
  readonly tokenPepper: string;
  readonly password: PasswordSection;
  readonly session: SessionSection;
  readonly registrationCode: RegistrationCodeSection;
  readonly rateLimit: RateLimitSection;
}

export interface AccessSection {
  readonly adminEmails: readonly string[];
}

export interface CalendarSection {
  readonly id: string;
  readonly serviceAccount: CalendarServiceAccount;
  readonly timeZone: string;
  readonly requestTimeoutMs: number;
  /**
   * Cuánto vale el último estado conocido del calendario. Sin esta caché, cada consulta al estado
   * de salud hablaría con Google: casi un segundo de espera y una llamada a su cuota por cada
   * sondeo de la plataforma de despliegue.
   */
  readonly statusCacheMs: number;
}

export interface LoggingSection {
  readonly level: LogLevel;
  readonly pretty: boolean;
}

export interface FeaturesSection {
  readonly enabledToolPacks: readonly string[];
  readonly calendarStartupCheck: boolean;
}

/** Configuración completa, agrupada por dominio funcional y de solo lectura. */
export interface AppConfig {
  readonly app: AppSection;
  readonly http: HttpSection;
  readonly db: DatabaseSection;
  readonly auth: AuthSection;
  readonly access: AccessSection;
  readonly calendar: CalendarSection;
  readonly logging: LoggingSection;
  readonly features: FeaturesSection;
}
