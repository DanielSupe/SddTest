import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { authApi } from '../api/endpoints.js';
import { useSubmit } from '../lib/use-submit.js';
import { Button, Field, Notice } from '../ui/primitives.js';

import { AuthLayout } from './auth-layout.js';

/**
 * No hay recuperación autónoma: sin correo saliente, la única prueba de que eres quien dices es un
 * código que te entrega un administrador. La pantalla lo dice desde el principio, para que nadie
 * espere un enlace que no va a llegar.
 */
export function ResetPasswordScreen(): ReactNode {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const { submitting, error, submit } = useSubmit(async () => {
    await authApi.resetPassword(email, code, newPassword);
    await navigate('/entrar?restablecida=1');
  });

  return (
    <AuthLayout
      title="Establecer una contraseña nueva"
      intro="Pide un código a quien administra el calendario. No enviamos correos de recuperación."
      footer={
        <p>
          <Link to="/entrar" className="font-medium text-ink underline underline-offset-4">
            Volver a entrar
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error !== null && <Notice>{error}</Notice>}

        <Field
          label="Correo"
          name="email"
          type="email"
          mono
          autoComplete="username"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />

        <Field
          label="Código de invitación"
          name="code"
          mono
          autoComplete="off"
          spellCheck={false}
          required
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        />

        <Field
          label="Contraseña nueva"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          hint="Se cerrarán todas tus sesiones abiertas."
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
          }}
        />

        <Button type="submit" disabled={submitting} className="mt-1">
          {submitting ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </form>
    </AuthLayout>
  );
}
