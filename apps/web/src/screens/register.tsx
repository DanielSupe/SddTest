import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { useSubmit } from '../lib/use-submit.js';
import { useSession } from '../session/session-context.js';
import { Button, Field, Notice } from '../ui/primitives.js';

import { AuthLayout } from './auth-layout.js';

/**
 * Crear la cuenta con el código que alguien te ha entregado.
 *
 * Cuando falla, el servidor responde lo mismo sea cual sea el motivo —dirección no invitada,
 * código erróneo, caducado o ya usado—, y aquí no se intenta adivinar cuál fue: se muestra su
 * mensaje y se dice qué hacer. Afinar el texto por nuestra cuenta convertiría el formulario en una
 * forma de averiguar quién está invitado.
 */
export function RegisterScreen(): ReactNode {
  const { register } = useSession();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const { submitting, error, submit } = useSubmit(async () => {
    await register(email, password, code.trim() === '' ? undefined : code.trim());
  });

  return (
    <AuthLayout
      title="Crear tu cuenta"
      intro="Necesitas el código que te haya entregado quien administra el calendario."
      footer={
        <p>
          ¿Ya tienes cuenta?{' '}
          <Link to="/entrar" className="font-medium text-ink underline underline-offset-4">
            Entrar
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error !== null && (
          <Notice>
            {error}
            <span className="mt-1 block text-ink-soft">
              Comprueba que el correo es el mismo al que te invitaron.
            </span>
          </Notice>
        )}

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
          hint="Te lo entrega una persona, no llega por correo."
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        />

        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          hint="Cuanto más larga, mejor."
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />

        <Button type="submit" disabled={submitting} className="mt-1">
          {submitting ? 'Creando…' : 'Crear cuenta'}
        </Button>
      </form>
    </AuthLayout>
  );
}
