import { type ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';

import { AccessScreen } from './screens/access.js';
import { AppLayout } from './screens/app-layout.js';
import { CalendarScreen } from './screens/calendar.js';
import { ChatScreen } from './screens/chat.js';
import { ProfileScreen } from './screens/profile.js';
import { RegisterScreen } from './screens/register.js';
import { ResetPasswordScreen } from './screens/reset-password.js';
import { SettingsScreen } from './screens/settings.js';
import { SignInScreen } from './screens/sign-in.js';
import { SessionProvider, useSession } from './session/session-context.js';

const ADMIN = 'admin';

/** Donde aterriza quien acaba de entrar: lo que la aplicación existe para hacer. */
const HOME = '/chat';

export function App(): ReactNode {
  return (
    <BrowserRouter>
      <SessionProvider>
        <Routes>
          <Route element={<OnlyWithoutSession />}>
            <Route path="/entrar" element={<SignInScreen />} />
            <Route path="/crear-cuenta" element={<RegisterScreen />} />
            <Route path="/recuperar" element={<ResetPasswordScreen />} />
          </Route>

          <Route element={<OnlyWithSession />}>
            <Route element={<AppLayout />}>
              <Route index element={<Navigate to={HOME} replace />} />
              <Route path="/chat" element={<ChatScreen />} />
              <Route path="/calendario" element={<CalendarScreen />} />
              <Route path="/perfil" element={<ProfileScreen />} />
              <Route path="/ajustes" element={<SettingsScreen />} />

              <Route element={<OnlyAdmins />}>
                <Route path="/accesos" element={<AccessScreen />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  );
}

/**
 * Mientras se pregunta a la API si hay sesión no se decide nada: mandar a la pantalla de acceso a
 * quien sí la tiene, aunque sea un instante, es un parpadeo que se ve en cada recarga.
 */
function OnlyWithSession(): ReactNode {
  const { user, loading } = useSession();

  if (loading) {
    return <Waiting />;
  }

  return user === null ? <Navigate to="/entrar" replace /> : <Outlet />;
}

function OnlyWithoutSession(): ReactNode {
  const { user, loading } = useSession();

  if (loading) {
    return <Waiting />;
  }

  return user === null ? <Outlet /> : <Navigate to={HOME} replace />;
}

/**
 * Ocultar el destino en la barra lateral no basta: quien escriba la dirección a mano llegaría
 * igual. El servidor lo rechazaría de todos modos, pero enseñar una pantalla que va a fallar es
 * una mala respuesta.
 */
function OnlyAdmins(): ReactNode {
  const { user } = useSession();

  return user?.role === ADMIN ? <Outlet /> : <Navigate to={HOME} replace />;
}

function Waiting(): ReactNode {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-soft">Abriendo…</p>
    </div>
  );
}
