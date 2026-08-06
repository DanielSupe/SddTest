import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { ENV_VARIABLE_NAMES } from '../src/config/schema.js';

/**
 * La plantilla y el esquema tienen que describir lo mismo. Comprobarlo aquí evita el fallo más
 * probable de esta capa: añadir una clave al esquema y olvidarla en la plantilla, de modo que
 * quien despliega no llega a enterarse de que existe.
 */
const ENV_EXAMPLE_PATH = fileURLToPath(new URL('../.env.example', import.meta.url));

const KEY_PATTERN = /^([A-Z][A-Z0-9_]*)=/gm;

function templateKeys(): string[] {
  const content = readFileSync(ENV_EXAMPLE_PATH, 'utf8');
  const keys: string[] = [];

  for (const match of content.matchAll(KEY_PATTERN)) {
    const [, key] = match;
    if (key !== undefined) {
      keys.push(key);
    }
  }

  return keys;
}

describe('.env.example', () => {
  it('documenta todas las claves que el esquema reconoce', () => {
    const documented = new Set(templateKeys());
    const missing = ENV_VARIABLE_NAMES.filter((name) => !documented.has(name));

    expect(missing).toEqual([]);
  });

  it('no declara ninguna clave que el esquema no reconozca', () => {
    const recognised = new Set(ENV_VARIABLE_NAMES);
    const unknown = templateKeys().filter((key) => !recognised.has(key));

    expect(unknown).toEqual([]);
  });

  it('no repite ninguna clave', () => {
    const keys = templateKeys();
    const duplicated = keys.filter((key, index) => keys.indexOf(key) !== index);

    expect(duplicated).toEqual([]);
  });
});
