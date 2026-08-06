import { type ReactNode } from 'react';

import { formatDate } from '../lib/format.js';
import { useSession } from '../session/session-context.js';
import { Pill } from '../ui/primitives.js';

import { ScreenHeader } from './screen-header.js';

const ADMIN = 'admin';

export function ProfileScreen(): ReactNode {
  const { user } = useSession();

  if (user === null) {
    return null;
  }

  const isAdmin = user.role === ADMIN;

  return (
    <>
      <ScreenHeader title="Perfil" />

      <section className="rounded-xl border border-paper-edge bg-white p-6">
        <dl className="flex flex-col gap-4 text-sm">
          <Row label="Correo">
            <span className="font-mono text-ink">{user.email}</span>
          </Row>
          <Row label="Permisos">
            <Pill tone={isAdmin ? 'admin' : 'member'}>
              {isAdmin ? 'administra accesos' : 'miembro'}
            </Pill>
          </Row>
          <Row label="Con cuenta desde">
            <span className="font-mono text-ink">{formatDate(user.createdAt)}</span>
          </Row>
        </dl>

        <p className="mt-6 border-t border-paper-edge pt-4 text-xs text-ink-soft">
          {isAdmin
            ? 'Tu dirección está declarada en la configuración del servidor: nadie puede retirarte el acceso desde la aplicación.'
            : 'Quien administra el calendario puede retirarte el acceso en cualquier momento.'}
        </p>
      </section>
    </>
  );
}

function Row({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <dt className="text-ink-soft">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
