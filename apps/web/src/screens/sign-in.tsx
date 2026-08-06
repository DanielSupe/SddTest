import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { useSubmit } from '../lib/use-submit.js';
import { useSession } from '../session/session-context.js';
import { Button, Field, Notice } from '../ui/primitives.js';

import { AuthLayout } from './auth-layout.js';

export function SignInScreen(): ReactNode {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const { submitting, error, submit } = useSubmit(async () => {
    await signIn(email, password);
  });

  return (
    <AuthLayout
      title="Entrar"
      footer={
        <p>
          ¿Has olvidado tu contraseña?{' '}
          <Link to="/recuperar" className="font-medium text-ink underline underline-offset-4">
            Pide un código y establece una nueva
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
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />

        <Button type="submit" disabled={submitting} className="mt-1">
          {submitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </AuthLayout>
  );
}
