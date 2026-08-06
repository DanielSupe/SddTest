import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { ApiError } from '../api/client.js';
import { accessApi } from '../api/endpoints.js';
import { type AccessEntry, type IssuedCode } from '../api/types.js';
import { formatDate } from '../lib/format.js';
import { useSubmit } from '../lib/use-submit.js';
import { useSession } from '../session/session-context.js';
import { CodeStub } from '../ui/code-stub.js';
import { Button, Field, Notice, Pill } from '../ui/primitives.js';

import { ScreenHeader } from './screen-header.js';

/**
 * Quién puede entrar.
 *
 * La pantalla gira alrededor de un momento: emitir un código. Todo lo demás —la relación, los
 * estados— está en gris y en calma para que ese momento sea lo único que llama la atención cuando
 * ocurre, porque es lo único que no se puede repetir.
 */
export function AccessScreen(): ReactNode {
  const { user } = useSession();
  const [entries, setEntries] = useState<AccessEntry[] | null>(null);
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);

  /**
   * La cancelación no es ceremonia: sin ella, dos recargas seguidas pueden llegar en el orden
   * contrario y dejar en pantalla la relación más vieja.
   */
  useEffect(() => {
    let cancelled = false;

    accessApi
      .list()
      .then((response) => {
        if (!cancelled) {
          setEntries(response?.entries ?? []);
          setListError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setListError(
            cause instanceof ApiError ? cause.message : 'No hemos podido cargar la relación.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloads]);

  const reload = useCallback(() => {
    setReloads((count) => count + 1);
  }, []);

  const show = useCallback(
    (code: IssuedCode) => {
      setIssued(code);
      reload();
    },
    [reload],
  );

  return (
    <div className="flex flex-col gap-8">
      <ScreenHeader
        title="Accesos"
        intro="Todas estas personas comparten el mismo calendario y pueden cambiar lo de las demás. Invita solo a quien deba tener esa confianza."
      />

      {issued !== null && (
        <CodeStub
          issued={issued}
          onDismiss={() => {
            setIssued(null);
          }}
        />
      )}

      <AuthorizeForm onIssued={show} />

      {listError !== null && <Notice>{listError}</Notice>}

      {entries === null ? (
        <p className="text-sm text-ink-soft">Cargando…</p>
      ) : (
        <AccessList
          entries={entries}
          currentEmail={user?.email ?? ''}
          onIssued={show}
          onChanged={reload}
        />
      )}
    </div>
  );
}

function AuthorizeForm({ onIssued }: { readonly onIssued: (code: IssuedCode) => void }): ReactNode {
  const [email, setEmail] = useState('');

  const { submitting, error, submit } = useSubmit(async () => {
    const code = await accessApi.authorize(email);
    setEmail('');
    if (code !== null) {
      onIssued(code);
    }
  });

  return (
    <section className="rounded-xl border border-paper-edge bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Invitar a alguien</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Te daremos un código para que se lo entregues tú.
      </p>

      <form
        onSubmit={submit}
        className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end"
        noValidate
      >
        <div className="flex-1">
          <Field
            label="Correo"
            name="email"
            type="email"
            mono
            required
            placeholder="persona@ejemplo.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Invitando…' : 'Invitar'}
        </Button>
      </form>

      {error !== null && <div className="mt-4">{<Notice>{error}</Notice>}</div>}
    </section>
  );
}

function AccessList({
  entries,
  currentEmail,
  onIssued,
  onChanged,
}: {
  readonly entries: readonly AccessEntry[];
  readonly currentEmail: string;
  readonly onIssued: (code: IssuedCode) => void;
  readonly onChanged: () => void;
}): ReactNode {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-paper-edge px-5 py-8 text-center text-sm text-ink-soft">
        Todavía no has invitado a nadie. Empieza por el formulario de arriba.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">
        {entries.length} {entries.length === 1 ? 'persona' : 'personas'}
      </h2>

      <ul className="flex flex-col gap-2">
        {entries.map((entry) => (
          <AccessRow
            key={entry.email}
            entry={entry}
            isSelf={entry.email === currentEmail}
            onIssued={onIssued}
            onChanged={onChanged}
          />
        ))}
      </ul>
    </section>
  );
}

function AccessRow({
  entry,
  isSelf,
  onIssued,
  onChanged,
}: {
  readonly entry: AccessEntry;
  readonly isSelf: boolean;
  readonly onIssued: (code: IssuedCode) => void;
  readonly onChanged: () => void;
}): ReactNode {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ni a uno mismo ni a quien se gestiona desde la configuración del servidor.
  const revocable = entry.id !== null && !entry.managedFromConfig && !isSelf;

  const run = (action: () => Promise<void>) => (): void => {
    setBusy(true);
    setError(null);
    action()
      .catch((cause: unknown) => {
        setError(cause instanceof ApiError ? cause.message : 'No se ha podido completar.');
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <li className="rounded-xl border border-paper-edge bg-white px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-sm text-ink">{entry.email}</p>
          <p className="mt-1 text-xs text-ink-soft">
            {entry.account === null
              ? entry.hasPendingCode
                ? 'Invitada, sin cuenta creada todavía'
                : 'Sin cuenta y sin código pendiente'
              : `Con cuenta desde el ${formatDate(entry.account.createdAt)}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={entry.status === 'active' ? 'active' : 'revoked'}>
            {entry.status === 'active' ? 'activa' : 'revocada'}
          </Pill>
          {entry.account !== null && (
            <Pill tone={entry.account.role === 'admin' ? 'admin' : 'member'}>
              {entry.account.role === 'admin' ? 'administra' : 'miembro'}
            </Pill>
          )}
          {entry.hasPendingCode && <Pill tone="pending">código pendiente</Pill>}
          {entry.managedFromConfig && <Pill tone="config">del servidor</Pill>}
        </div>

        <div className="flex items-center gap-1">
          {entry.id !== null && entry.status === 'active' && (
            <Button
              variant="quiet"
              disabled={busy}
              className="px-3 py-1.5 text-xs"
              onClick={run(async () => {
                const code = await accessApi.issueCode(entry.id ?? '');
                if (code !== null) {
                  onIssued(code);
                }
              })}
            >
              {entry.hasPendingCode ? 'Código nuevo' : 'Dar código'}
            </Button>
          )}

          {revocable && entry.status === 'active' && (
            <Button
              variant="danger"
              disabled={busy}
              className="px-3 py-1.5 text-xs"
              onClick={run(async () => {
                await accessApi.revoke(entry.id ?? '');
                onChanged();
              })}
            >
              Retirar acceso
            </Button>
          )}
        </div>
      </div>

      {entry.managedFromConfig && (
        <p className="mt-3 border-t border-paper-edge pt-3 text-xs text-ink-soft">
          Esta dirección está declarada en la configuración del servidor. Para retirarle el acceso
          hay que quitarla de ahí y reiniciar.
        </p>
      )}

      {error !== null && <p className="mt-3 text-xs text-rust">{error}</p>}
    </li>
  );
}
