import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles.css';

/**
 * La configuración se valida al cargarse, y si no es válida no hay aplicación que mostrar. Por eso
 * se importa de forma diferida: así el fallo se puede recoger y contar en pantalla, en lugar de
 * dejar la página en blanco y el motivo escondido en la consola.
 */

const container = document.getElementById('root');

if (container === null) {
  throw new Error('No se encuentra el elemento #root en el documento');
}

const root = createRoot(container);

try {
  const { App } = await import('./app.js');

  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
} catch (error) {
  root.render(
    <div className="mx-auto max-w-xl px-6 py-16">
      <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">
        La aplicación no está bien configurada
      </h1>
      <pre className="mt-4 overflow-x-auto rounded-lg border border-rust/30 bg-rust/8 p-4 font-mono text-xs text-rust">
        {error instanceof Error ? error.message : String(error)}
      </pre>
      <p className="mt-4 text-sm text-ink-soft">
        Corrige el archivo de entorno y vuelve a construir el sitio.
      </p>
    </div>,
  );
}
