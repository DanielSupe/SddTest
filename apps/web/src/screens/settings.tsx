import { useState, type ReactNode } from 'react';

import { authApi } from '../api/endpoints.js';
import { useSubmit } from '../lib/use-submit.js';
import { Button, Field, Notice } from '../ui/primitives.js';

import { ScreenHeader } from './screen-header.js';

export function SettingsScreen(): ReactNode {
  return (
    <>
      <ScreenHeader title="Ajustes" />
      <ChangePassword />
    </>
  );
}

function ChangePassword(): ReactNode {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);

  const { submitting, error, submit } = useSubmit(async () => {
    await authApi.changePassword(currentPassword, newPassword);
    setCurrentPassword('');
    setNewPassword('');
    setDone(true);
  });

  return (
    <section className="max-w-md rounded-xl border border-paper-edge bg-white p-6">
      <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">
        Cambiar la contraseña
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Tu sesión de aquí seguirá abierta. Las demás se cerrarán.
      </p>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-4" noValidate>
        {error !== null && <Notice>{error}</Notice>}
        {done && error === null && <Notice tone="info">Contraseña cambiada.</Notice>}

        <Field
          label="Contraseña actual"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => {
            setCurrentPassword(event.target.value);
            setDone(false);
          }}
        />

        <Field
          label="Contraseña nueva"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            setDone(false);
          }}
        />

        <Button type="submit" disabled={submitting} className="self-start">
          {submitting ? 'Guardando…' : 'Cambiar contraseña'}
        </Button>
      </form>
    </section>
  );
}
