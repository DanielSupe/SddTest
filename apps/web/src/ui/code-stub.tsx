import { useState, type ReactNode } from 'react';

import { formatDateTime } from '../lib/format.js';
import { type IssuedCode } from '../api/types.js';

import { Button } from './primitives.js';

/**
 * El resguardo del código.
 *
 * Es la única pieza de la interfaz que existe para un momento y no para un estado: aparece cuando
 * se emite un código, se copia, y desaparece. Después no hay forma de volver a verlo, porque el
 * servidor solo guarda su resumen.
 *
 * De ahí su forma: un talón arrancado, con el borde dentado y el ámbar que no se usa en ninguna
 * otra parte. Que llame la atención no es decoración; es que si alguien lo cierra sin copiarlo,
 * tiene que emitir otro.
 */
export function CodeStub({
  issued,
  onDismiss,
}: {
  readonly issued: IssuedCode;
  readonly onDismiss: () => void;
}): ReactNode {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(issued.code);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      // Sin permiso de portapapeles —o sin canal cifrado— no se puede copiar por código.
      setCopyFailed(true);
    }
  };

  return (
    <section
      aria-label="Código de invitación recién emitido"
      className="stub-notched tear-in rounded-b-xl border border-marigold/50 border-t-0
        bg-white pt-5 shadow-[0_1px_0_var(--color-paper-edge)]"
    >
      <div className="flex flex-col gap-4 px-5 pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-marigold-deep">
            Código de invitación
          </span>
          <span className="font-mono text-xs text-ink-soft">{issued.email}</span>
        </div>

        <p className="font-mono text-xl font-medium tracking-[0.08em] break-all text-ink sm:text-2xl">
          {issued.code}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void copy()} aria-live="polite">
            {copied ? 'Copiado' : 'Copiar código'}
          </Button>
          <Button variant="quiet" onClick={onDismiss}>
            Ya lo he entregado
          </Button>
        </div>

        {copyFailed && (
          <p className="text-xs text-rust">
            El navegador no ha dejado copiarlo. Selecciónalo y cópialo a mano.
          </p>
        )}

        <p className="border-t border-paper-edge pt-3 text-xs text-ink-soft">
          Entrégalo por donde tú quieras: no lo enviamos nosotros. Caduca el{' '}
          <span className="font-mono">{formatDateTime(issued.expiresAt)}</span> y{' '}
          <strong className="font-semibold text-ink">no volverá a mostrarse</strong>. Si se pierde,
          emite uno nuevo.
        </p>
      </div>
    </section>
  );
}
