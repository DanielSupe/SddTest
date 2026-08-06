import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  err,
  ok,
  type AgentTool,
  type CalendarAccess,
  type ToolContext,
  type ToolPack,
} from '../src/shared/agent/index.js';

const AGENT_DIR = fileURLToPath(new URL('../src/shared/agent', import.meta.url));

/**
 * Los contratos del agente son declaraciones, no implementación: solo pueden apoyarse en `zod`
 * para tipar el esquema de entrada y en los tipos compartidos con el frontend.
 */
const ALLOWED_IMPORTS = new Set(['zod', '@app/contracts']);

const IMPORT_PATTERN = /from\s+'([^']+)'/g;

function externalImports(): string[] {
  const found = new Set<string>();

  for (const file of readdirSync(AGENT_DIR).filter((name) => name.endsWith('.ts'))) {
    const content = readFileSync(join(AGENT_DIR, file), 'utf8');
    for (const match of content.matchAll(IMPORT_PATTERN)) {
      const [, specifier] = match;
      if (specifier !== undefined && !specifier.startsWith('.')) {
        found.add(packageOf(specifier));
      }
    }
  }

  return [...found];
}

/** `zod/v4` → `zod`; `@app/contracts/x` → `@app/contracts`. */
function packageOf(specifier: string): string {
  const segments = specifier.split('/');
  return specifier.startsWith('@') ? segments.slice(0, 2).join('/') : (segments[0] ?? specifier);
}

describe('contratos del agente', () => {
  it('no importa ninguna dependencia que no sea zod o los contratos compartidos', () => {
    const noPermitidas = externalImports().filter((paquete) => !ALLOWED_IMPORTS.has(paquete));

    expect(noPermitidas).toEqual([]);
  });

  it('permite declarar una herramienta con entrada tipada y guardarla en un paquete', () => {
    const input = z.object({ from: z.iso.datetime(), to: z.iso.datetime() });

    const listEvents: AgentTool<z.infer<typeof input>, { count: number }> = {
      name: 'calendar.list_events',
      description: 'Lista los eventos del calendario entre dos instantes.',
      input,
      effect: 'read',
      execute(_input, context) {
        // Lo que importa de esta prueba es que el contexto lleva quién pide y el calendario ya
        // resuelto: es lo que la fase 3 necesita para anotar autoría.
        expect(context.requestedBy.role).toBe('admin');
        return Promise.resolve(ok({ count: 0 }));
      },
    };

    const pack: ToolPack = { name: 'calendar', tools: [listEvents] };

    expect(pack.tools).toHaveLength(1);
    expect(pack.tools[0]?.effect).toBe('read');
  });

  it('ejecuta una herramienta con un calendario falso y un contexto completo', async () => {
    const calendar: CalendarAccess = {
      checkConnection: () =>
        Promise.resolve(ok({ id: 'cal-1', name: 'Compartido', timeZone: 'America/Bogota' })),
    };

    const context: ToolContext = {
      requestedBy: { id: 'u-1', email: 'admin@ejemplo.com', role: 'admin' },
      calendar,
      now: new Date('2026-01-01T00:00:00.000Z'),
    };

    const connection = await context.calendar.checkConnection();

    expect(connection.ok).toBe(true);
    expect(connection.ok === true && connection.value.timeZone).toBe('America/Bogota');
  });

  it('distingue resultado correcto de fallo', () => {
    const correcto = ok(42);
    const fallido = err({ code: 'BOOM', message: 'ha fallado', retryable: false });

    expect(correcto.ok === true && correcto.value).toBe(42);
    expect(fallido.ok === false && fallido.error.code).toBe('BOOM');
  });
});
