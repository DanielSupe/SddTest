import { type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';

import { useSession } from '../session/session-context.js';
import { Button, Pill, Wordmark } from '../ui/primitives.js';

const ADMIN = 'admin';

/**
 * El armazón de la aplicación una vez dentro.
 *
 * La barra lateral va en tinta, igual que el talón de las pantallas de acceso: quien entra
 * reconoce la misma pieza en el mismo sitio, ahora convertida en el sitio desde donde se navega.
 *
 * Los destinos están separados en dos grupos porque son dos cosas distintas: lo que la aplicación
 * hace, y lo que es tuyo. No es decoración; es la única jerarquía que hay que entender aquí.
 */
export function AppLayout(): ReactNode {
  const { user, signOut } = useSession();

  if (user === null) {
    return null;
  }

  const isAdmin = user.role === ADMIN;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="flex flex-col gap-6 bg-ink px-5 py-5 text-paper lg:gap-8 lg:px-6 lg:py-8">
        <Wordmark className="text-lg" />

        {/* En pantalla estrecha los destinos envuelven en lugar de desplazarse: cinco etiquetas
            cortas caben en dos filas, y así ninguna queda escondida detrás de un gesto. */}
        <nav className="flex gap-x-6 gap-y-2 max-lg:flex-wrap lg:flex-1 lg:flex-col lg:gap-6">
          <NavGroup label="El calendario">
            <NavItem to="/chat">Chat</NavItem>
            <NavItem to="/calendario">Calendario</NavItem>
            {isAdmin && <NavItem to="/accesos">Accesos</NavItem>}
          </NavGroup>

          <NavGroup label="Lo tuyo">
            <NavItem to="/perfil">Perfil</NavItem>
            <NavItem to="/ajustes">Ajustes</NavItem>
          </NavGroup>
        </nav>

        <div className="flex flex-col gap-3 border-t border-paper/15 pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate font-mono text-xs text-paper/60">{user.email}</span>
            <Pill tone={isAdmin ? 'admin' : 'member'}>{isAdmin ? 'administra' : 'miembro'}</Pill>
          </div>
          <Button
            variant="onDark"
            onClick={() => void signOut()}
            className="w-full py-2 text-xs max-lg:w-auto max-lg:self-start"
          >
            Salir
          </Button>
        </div>
      </aside>

      <main className="px-5 py-8 sm:px-8 sm:py-10 lg:px-12">
        <div className="mx-auto max-w-3xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function NavGroup({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <div className="flex flex-col gap-1">
      <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-paper/40 max-lg:hidden">
        {label}
      </p>
      <div className="flex gap-1 max-lg:flex-row max-lg:flex-wrap lg:flex-col">{children}</div>
    </div>
  );
}

function NavItem({
  to,
  children,
}: {
  readonly to: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
          isActive ? 'bg-paper text-ink' : 'text-paper/65 hover:bg-paper/10 hover:text-paper'
        }`
      }
    >
      {children}
    </NavLink>
  );
}
