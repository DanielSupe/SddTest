import { type ReactNode } from 'react';

/** El encabezado de cada pantalla, para que todas se presenten igual. */
export function ScreenHeader({
  title,
  intro,
}: {
  readonly title: string;
  readonly intro?: string;
}): ReactNode {
  return (
    <header className="mb-7">
      <h1
        className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink"
        style={{ fontVariationSettings: "'wdth' 92" }}
      >
        {title}
      </h1>
      {intro !== undefined && <p className="mt-2 max-w-2xl text-sm text-ink-soft">{intro}</p>}
    </header>
  );
}

/**
 * Lo que todavía no existe se dice así: qué ocupará este sitio y que aún no está. Enseñar una
 * interfaz falsa se prueba una vez, no funciona, y a partir de ahí nadie se fía del resto.
 */
export function ComingSoon({
  eyebrow,
  title,
  children,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <section className="rounded-xl border border-dashed border-ink-soft/35 bg-paper-deep/50 px-6 py-12 text-center sm:py-16">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-soft">{eyebrow}</p>
      <h2
        className="mt-3 font-display text-2xl font-semibold tracking-[-0.03em] sm:text-3xl"
        style={{ fontVariationSettings: "'wdth' 92" }}
      >
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm text-ink-soft">{children}</p>
    </section>
  );
}
