import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Las dos reglas de frontera de la arquitectura, comprobadas en lugar de confiadas a la memoria.
 *
 * No son estilo: si un controlador consulta la base de datos, la lógica empieza a repartirse entre
 * capas; si un servicio recibe la petición, deja de poder usarse desde el arranque o desde otro
 * módulo. Ambas se rompen sin querer, y una revisión a ojo no las detecta.
 */

const SRC = fileURLToPath(new URL('../src', import.meta.url));

/** Código escrito por una máquina: no se le aplican nuestras reglas. */
const GENERATED = 'generated';

const IMPORT_PATTERN = /from\s+'([^']+)'/g;

function sourceFiles(directory: string): string[] {
  const found: string[] = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name !== GENERATED) {
        found.push(...sourceFiles(join(directory, entry.name)));
      }
      continue;
    }
    if (entry.name.endsWith('.ts')) {
      found.push(join(directory, entry.name));
    }
  }

  return found;
}

function importsOf(file: string): string[] {
  const content = readFileSync(file, 'utf8');
  const specifiers: string[] = [];

  for (const match of content.matchAll(IMPORT_PATTERN)) {
    const [, specifier] = match;
    if (specifier !== undefined) {
      specifiers.push(specifier);
    }
  }

  return specifiers;
}

function filesEndingIn(suffix: string): string[] {
  return sourceFiles(SRC).filter((file) => file.endsWith(suffix));
}

function relative(file: string): string {
  return file.slice(SRC.length + 1).replaceAll('\\', '/');
}

describe('fronteras de la arquitectura', () => {
  it('hay controladores y servicios que comprobar', () => {
    // Si los patrones dejaran de encontrar archivos, las dos pruebas siguientes pasarían en vacío.
    expect(filesEndingIn('.controller.ts').length).toBeGreaterThan(0);
    expect(filesEndingIn('.service.ts').length).toBeGreaterThan(0);
  });

  it('ningún controlador toca la base de datos', () => {
    const infractores = filesEndingIn('.controller.ts').filter((file) =>
      importsOf(file).some(
        (specifier) =>
          specifier.includes('shared/db') ||
          specifier.includes('generated/prisma') ||
          specifier.startsWith('@prisma/'),
      ),
    );

    expect(infractores.map(relative)).toEqual([]);
  });

  it('ningún servicio conoce Express', () => {
    const infractores = filesEndingIn('.service.ts').filter((file) =>
      importsOf(file).some(
        (specifier) => specifier === 'express' || specifier.startsWith('express/'),
      ),
    );

    expect(infractores.map(relative)).toEqual([]);
  });

  it('solo el módulo de configuración lee el entorno', () => {
    const infractores = sourceFiles(SRC)
      .filter((file) => !relative(file).startsWith('config/'))
      .filter((file) => /process\.env/.test(readFileSync(file, 'utf8')));

    expect(infractores.map(relative)).toEqual([]);
  });
});
