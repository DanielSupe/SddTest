import { type AnyAgentTool } from './tool.js';

/**
 * Conjunto de herramientas que se habilita entero desde `config.features.enabledToolPacks`.
 * Añadir un proveedor nuevo pasa a ser un módulo más un valor de configuración, sin tocar el
 * bucle del agente.
 */
export interface ToolPack {
  readonly name: string;
  readonly tools: readonly AnyAgentTool[];
}
