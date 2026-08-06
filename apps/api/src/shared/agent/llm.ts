import { type Result } from './result.js';

/**
 * Contrato del modelo de lenguaje. Lo implementará un cliente concreto en la fase 2; aquí solo se
 * fija la forma para que el bucle del agente no dependa de un proveedor.
 */

export const LLM_ROLES = ['system', 'user', 'assistant', 'tool'] as const;

export type LlmRole = (typeof LLM_ROLES)[number];

export interface LlmMessage {
  readonly role: LlmRole;
  readonly content: string;
  /** Presente solo en los mensajes de rol `tool`: enlaza la respuesta con la llamada que la pidió. */
  readonly toolCallId?: string | undefined;
}

export interface LlmToolCall {
  readonly id: string;
  readonly name: string;
  /** Sin validar todavía: lo valida el esquema de la herramienta antes de ejecutarla. */
  readonly arguments: unknown;
}

/**
 * Declaración de una herramienta tal como la espera el proveedor. Es `unknown` a propósito: cada
 * proveedor acepta un dialecto distinto de esquema —Gemini no admite JSON Schema completo, sino un
 * subconjunto de OpenAPI sin referencias— y esa traducción pertenece a su cliente.
 */
export interface LlmToolDeclaration {
  readonly name: string;
  readonly description: string;
  readonly parameters: unknown;
}

export interface LlmRequest {
  readonly messages: readonly LlmMessage[];
  readonly tools?: readonly LlmToolDeclaration[] | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface LlmResponse {
  /** `null` cuando el modelo responde únicamente con llamadas a herramientas. */
  readonly text: string | null;
  readonly toolCalls: readonly LlmToolCall[];
}

export const LLM_FAILURE_KINDS = [
  'unavailable',
  'rate_limited',
  'invalid_request',
  'refused',
] as const;

export type LlmFailureKind = (typeof LLM_FAILURE_KINDS)[number];

export interface LlmFailure {
  readonly kind: LlmFailureKind;
  readonly message: string;
}

export interface LlmPort {
  generate(request: LlmRequest): Promise<Result<LlmResponse, LlmFailure>>;
}
