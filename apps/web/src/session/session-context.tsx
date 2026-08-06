import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { whenSessionLost } from '../api/client.js';
import { authApi } from '../api/endpoints.js';
import { type CurrentUser } from '../api/types.js';

/**
 * Quién está usando la aplicación.
 *
 * La sesión vive en una cookie que este código no puede leer, así que el estado no se deduce: se
 * pregunta a la API al arrancar. Mientras no haya respuesta, `loading` evita el parpadeo de mandar
 * a la pantalla de acceso a alguien que sí tiene sesión.
 */

interface SessionState {
  readonly user: CurrentUser | null;
  readonly loading: boolean;
  readonly signIn: (email: string, password: string) => Promise<void>;
  readonly register: (email: string, password: string, code?: string) => Promise<void>;
  readonly signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }): ReactNode {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Cualquier respuesta de «no autenticado», venga de donde venga, deja la aplicación sin sesión.
    whenSessionLost(() => {
      setUser(null);
    });

    authApi
      .currentUser()
      .then((response) => {
        setUser(response?.user ?? null);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await authApi.signIn(email, password);
    setUser(response?.user ?? null);
  }, []);

  const register = useCallback(async (email: string, password: string, code?: string) => {
    const response = await authApi.register(email, password, code);
    setUser(response?.user ?? null);
  }, []);

  const signOut = useCallback(async () => {
    await authApi.signOut();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, register, signOut }),
    [user, loading, signIn, register, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionState {
  const session = use(SessionContext);

  if (session === null) {
    throw new Error('useSession se ha usado fuera de SessionProvider');
  }

  return session;
}
