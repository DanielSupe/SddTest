import { type Role } from '@app/contracts';
import { type z } from 'zod';

import { type CalendarAccess } from './calendar-access.js';
import { type Result } from './result.js';

/**
 * Gobierna si una operación exige confirmación humana antes de ejecutarse. Se declara ahora
 * porque decidirlo cuando existan seis herramientas obligaría a revisarlas todas.
 */
export const TOOL_EFFECTS = ['read', 'write'] as const;

export type ToolEffect = (typeof TOOL_EFFECTS)[number];

/** Quién pidió la operación. Necesario para anotar autoría en los eventos y para auditar después. */
export interface ToolRequester {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
}

export interface ToolContext {
  readonly requestedBy: ToolRequester;
  readonly calendar: CalendarAccess;
  /** El reloj entra por aquí para que una conversación pueda reproducirse en una prueba. */
  readonly now: Date;
  readonly signal?: AbortSignal | undefined;
}

export interface ToolFailure {
  readonly code: string;
  /** Lo lee el modelo para decidir si reintenta o cambia de estrategia: escríbelo para él. */
  readonly message: string;
  readonly retryable: boolean;
}

export interface AgentTool<Input, Output> {
  /** Identificador que usa el modelo, con espacio de nombres: `calendar.list_events`. */
  readonly name: string;
  /** Lo lee el modelo: es prompt, no documentación. */
  readonly description: string;
  /** Fuente de verdad de la entrada. La traducción al esquema del proveedor vive en su cliente. */
  readonly input: z.ZodType<Input>;
  readonly effect: ToolEffect;

  execute(input: Input, context: ToolContext): Promise<Result<Output, ToolFailure>>;
}

/**
 * Forma sin tipar de una herramienta, para poder guardar varias juntas en un paquete. Se declara
 * `execute` como método —y no como propiedad de tipo función— porque así TypeScript acepta
 * herramientas con entradas concretas dentro de una lista homogénea.
 */
export type AnyAgentTool = AgentTool<unknown, unknown>;
