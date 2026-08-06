import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

import { config } from '../config/index.js';

/**
 * Las piezas de las que está hecha la interfaz.
 *
 * El ámbar no aparece aquí: se reserva entero para el resguardo del código. Las acciones
 * principales van en tinta, que es firme sin competir con lo único que debe destacar en pantalla.
 */

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium ' +
  'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50';

const BUTTON_VARIANTS = {
  primary: 'bg-ink text-paper hover:bg-[#2b2957]',
  quiet: 'border border-paper-edge bg-white/70 text-ink hover:bg-white',
  danger: 'text-rust hover:bg-rust/10',
  /**
   * Para las superficies en tinta, como la barra lateral. Es una variante y no unas clases
   * sueltas encima de `quiet` porque el orden en que Tailwind emite las reglas no es el orden en
   * que se escriben: un `bg-transparent` añadido a mano puede perder contra el `bg-white` de la
   * variante y dejar el botón gris sin que nada avise.
   */
  onDark: 'border border-paper/25 text-paper hover:bg-paper/10',
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: keyof typeof BUTTON_VARIANTS;
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps): ReactNode {
  return (
    <button className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`} {...props} />
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
  readonly hint?: string;
  /** Los datos que se copian y se entregan —correos, códigos— van en monoespaciada. */
  readonly mono?: boolean;
}

export function Field({ label, hint, mono = false, id, ...props }: FieldProps): ReactNode {
  const fieldId = id ?? props.name ?? label;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={fieldId}
        className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-soft"
      >
        {label}
      </label>
      <input
        id={fieldId}
        className={`w-full rounded-lg border border-paper-edge bg-white px-3 py-2.5 text-ink
          placeholder:text-ink-soft/50 transition-colors duration-150
          hover:border-ink-soft/40 ${mono ? 'font-mono' : ''}`}
        {...props}
      />
      {hint !== undefined && <p className="text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

const PILL_TONES = {
  active: 'bg-sage/12 text-sage',
  revoked: 'bg-rust/12 text-rust',
  admin: 'bg-ink text-paper',
  member: 'bg-paper-deep text-ink-soft',
  config: 'border border-marigold/60 text-marigold-deep',
  pending: 'bg-paper-deep text-ink-soft',
} as const;

export function Pill({
  tone,
  children,
}: {
  readonly tone: keyof typeof PILL_TONES;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px]
        font-medium tracking-wide ${PILL_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/**
 * Un aviso. Los errores no se disculpan ni son vagos: dicen qué ha pasado, y cuando se puede,
 * qué hacer a continuación.
 */
export function Notice({
  tone = 'error',
  children,
}: {
  readonly tone?: 'error' | 'info';
  readonly children: ReactNode;
}): ReactNode {
  const styles =
    tone === 'error'
      ? 'border-rust/30 bg-rust/8 text-rust'
      : 'border-paper-edge bg-paper-deep text-ink-soft';

  return (
    <div role="alert" className={`rounded-lg border px-3.5 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function Wordmark({ className = '' }: { readonly className?: string }): ReactNode {
  return (
    <span
      className={`font-display font-semibold tracking-[-0.02em] ${className}`}
      style={{ fontVariationSettings: "'wdth' 90" }}
    >
      {config.app.name}
    </span>
  );
}
