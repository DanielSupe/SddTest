import { type ReactNode } from 'react';

import { Wordmark } from '../ui/primitives.js';

/**
 * Las pantallas de entrada.
 *
 * El talón de la izquierda no es decoración: dice de qué va esto —un calendario al que se entra
 * por invitación— antes de que nadie escriba nada. La costura perforada que lo separa del
 * formulario es uno de los dos únicos sitios donde aparece ese lenguaje.
 */
export function AuthLayout({
  title,
  intro,
  children,
  footer,
}: {
  readonly title: string;
  readonly intro?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}): ReactNode {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[26rem_1fr]">
      <aside className="relative flex flex-col justify-between gap-8 bg-ink px-6 py-8 text-paper lg:px-10 lg:py-12">
        <div className="flex flex-col gap-5">
          <Wordmark className="text-xl lg:text-2xl" />

          <p className="max-w-[17rem] text-sm leading-relaxed text-paper/70 max-lg:hidden">
            Un solo calendario, compartido por las personas a las que se ha invitado. Quien entra
            puede ver y cambiar lo de todos, así que solo entra quien recibe un código.
          </p>
        </div>

        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-paper/45 max-lg:hidden">
          Acceso · solo por invitación
        </p>

        {/* La costura. Solo en pantallas anchas, donde hay dos partes que separar. */}
        <div
          aria-hidden="true"
          className="perforation-y absolute inset-y-0 right-0 w-[7px] max-lg:hidden"
        />
      </aside>

      {/* El formulario se ancla junto a la costura, no flota en el centro del blanco: así la
          lectura va del talón a la acción en una sola línea. */}
      <main className="flex items-center px-6 py-10 max-lg:justify-center lg:px-14 xl:px-20">
        <div className="w-full max-w-sm">
          <h1
            className="font-display text-[2rem] font-semibold leading-tight tracking-[-0.03em] text-ink"
            style={{ fontVariationSettings: "'wdth' 92" }}
          >
            {title}
          </h1>

          {intro !== undefined && <p className="mt-2 text-sm text-ink-soft">{intro}</p>}

          <div className="mt-7">{children}</div>

          {footer !== undefined && (
            <div className="mt-7 border-t border-paper-edge pt-5 text-sm text-ink-soft">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
