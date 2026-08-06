import { api } from './client.js';
import { type AccessEntry, type CurrentUser, type IssuedCode } from './types.js';

/** Las operaciones de la API, con nombres que dicen lo que hace cada una. */

export const authApi = {
  signIn: (email: string, password: string): Promise<{ user: CurrentUser } | null> =>
    api.post('/auth/login', { email, password }),

  register: (
    email: string,
    password: string,
    code?: string,
  ): Promise<{ user: CurrentUser } | null> =>
    api.post(
      '/auth/register',
      code === undefined ? { email, password } : { email, password, code },
    ),

  resetPassword: (email: string, code: string, newPassword: string): Promise<null> =>
    api.post<null>('/auth/password/reset', { email, code, newPassword }).then(() => null),

  changePassword: (currentPassword: string, newPassword: string): Promise<null> =>
    api.post<null>('/auth/password', { currentPassword, newPassword }).then(() => null),

  currentUser: (): Promise<{ user: CurrentUser } | null> => api.get('/auth/me'),

  signOut: (): Promise<null> => api.post<null>('/auth/logout').then(() => null),
};

export const accessApi = {
  list: (): Promise<{ entries: AccessEntry[] } | null> => api.get('/admin/access'),

  authorize: (email: string): Promise<IssuedCode | null> => api.post('/admin/access', { email }),

  issueCode: (grantId: string): Promise<IssuedCode | null> =>
    api.post(`/admin/access/${grantId}/code`),

  revoke: (grantId: string): Promise<null> =>
    api.post<null>(`/admin/access/${grantId}/revoke`).then(() => null),
};
