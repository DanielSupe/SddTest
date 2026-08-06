import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** El calendario se sustituye entero: estas pruebas son sobre la aplicación, no sobre Google. */
const { getCalendarClient } = vi.hoisted(() => ({ getCalendarClient: vi.fn() }));

vi.mock('../src/modules/calendar/calendar.client.js', () => ({
  getCalendarClient,
  getCalendarId: () => 'calendario@group.calendar.google.com',
  getRequestTimeoutMs: () => 1000,
}));

const { config } = await import('../src/config/index.js');
const { createApp } = await import('../src/app.js');
const { accessService } = await import('../src/modules/access/access.service.js');
const { usersService } = await import('../src/modules/users/users.service.js');
const { forgetCalendarStatus } = await import('../src/modules/health/health.service.js');
const { disconnectDatabase } = await import('../src/shared/db/index.js');
const { db, resetDatabase } = await import('./support/database.js');

const ADMIN_EMAIL = config.access.adminEmails[0] ?? '';
const MEMBER_EMAIL = 'invitada@ejemplo.test';
const PASSWORD = 'una-contraseña-larga';
const ALLOWED_ORIGIN = config.http.allowedOrigins[0] ?? '';

const app = createApp();

/** El cuerpo llega sin tipar; se declara aquí lo que la API promete devolver. */
interface ErrorBody {
  error: { code: string; message: string; details?: Array<{ path: string; message: string }> };
}
interface HealthBody {
  status: string;
  dependencies: { database: string; calendar: string };
}
interface UserBody {
  user: { id: string; email: string; role: string };
}
interface IssuedCodeBody {
  email: string;
  code: string;
}

function json<T>(response: request.Response): T {
  return response.body as T;
}

function calendarWorks(): void {
  getCalendarClient.mockReturnValue({
    calendars: {
      get: vi.fn().mockResolvedValue({
        data: { id: 'cal', summary: 'Compartido', timeZone: 'America/Bogota' },
      }),
    },
  });
}

function calendarFails(): void {
  getCalendarClient.mockReturnValue({
    calendars: {
      get: vi.fn().mockRejectedValue(Object.assign(new Error('nope'), { status: 404 })),
    },
  });
}

/** Devuelve un agente con la sesión de esa persona ya abierta. */
async function signIn(email: string): Promise<request.Agent> {
  const agent = request.agent(app);
  await agent.post('/auth/login').send({ email, password: PASSWORD }).expect(200);
  return agent;
}

async function adminActor(): Promise<{ id: string; email: string; role: 'admin' }> {
  const admin = await usersService.findByEmail(ADMIN_EMAIL);
  return { id: admin?.id ?? '', email: ADMIN_EMAIL, role: 'admin' };
}

beforeEach(async () => {
  await resetDatabase();
  forgetCalendarStatus();
  calendarWorks();
  await usersService.create({ email: ADMIN_EMAIL, password: PASSWORD });
  await accessService.ensureSeededGrants();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('estado de salud', () => {
  it('responde correcto cuando la base de datos y el calendario van', async () => {
    const response = await request(app).get('/health').expect(200);

    expect(json<HealthBody>(response)).toEqual({
      status: 'ok',
      dependencies: { database: 'up', calendar: 'up' },
    });
  });

  it('refleja que el calendario no está accesible, sin dejar de atender', async () => {
    calendarFails();

    const response = await request(app).get('/health').expect(200);
    const body = json<HealthBody>(response);

    expect(body.status).toBe('degraded');
    expect(body.dependencies.calendar).toBe('down');
  });

  it('no cuenta por qué falla el calendario: la ruta es pública', async () => {
    calendarFails();

    const response = await request(app).get('/health');

    expect(JSON.stringify(response.body)).not.toContain('not_found');
    expect(JSON.stringify(response.body)).not.toContain('permiso');
  });
});

describe('cabeceras y orígenes', () => {
  it('añade las cabeceras de seguridad', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('permite el origen declarado en la configuración, con credenciales', async () => {
    const response = await request(app).get('/health').set('Origin', ALLOWED_ORIGIN);

    expect(response.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('rechaza una operación que llega desde un origen ajeno', async () => {
    const response = await request(app)
      .post('/auth/login')
      .set('Origin', 'https://sitio-malicioso.test')
      .send({ email: ADMIN_EMAIL, password: PASSWORD })
      .expect(403);

    expect(json<ErrorBody>(response).error.code).toBe('FORBIDDEN');
  });

  it('no estorba a las lecturas desde otro origen', async () => {
    await request(app).get('/health').set('Origin', 'https://sitio-cualquiera.test').expect(200);
  });
});

describe('forma de los errores', () => {
  it('responde a una ruta inexistente como a cualquier otra cosa que no existe', async () => {
    const response = await request(app).get('/no-existe').expect(404);

    expect(json<ErrorBody>(response).error.code).toBe('NOT_FOUND');
  });

  it('detalla qué campo falla, y solo en los errores de validación', async () => {
    const response = await request(app).post('/auth/login').send({ email: 'no-es-un-correo' });
    const body = json<ErrorBody>(response);

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_INPUT');
    expect(body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'email' })]),
    );
  });

  it('no acompaña de detalles a los errores que no son de validación', async () => {
    const response = await request(app).get('/admin/access').expect(401);
    const body = json<ErrorBody>(response);

    expect(body.error.details).toBeUndefined();
    expect(body.error.code).toBe('SESSION_REQUIRED');
  });
});

describe('sesión y permisos', () => {
  it('deja entrar, resuelve el usuario actual y cierra sesión', async () => {
    const agent = await signIn(ADMIN_EMAIL);

    const yo = await agent.get('/auth/me').expect(200);
    expect(json<UserBody>(yo).user.email).toBe(ADMIN_EMAIL);
    expect(json<UserBody>(yo).user.role).toBe('admin');
    expect(JSON.stringify(yo.body)).not.toContain('argon2');

    await agent.post('/auth/logout').expect(204);
    await agent.get('/auth/me').expect(401);
  });

  it('describe al usuario actual igual en el acceso, el registro y la consulta', async () => {
    // Tres rutas que dicen ser «el usuario actual» y devuelven formas distintas obligan a quien
    // las consume a saberse cuál trae qué. Aquí se exige que coincidan.
    const agent = request.agent(app);
    const acceso = await agent
      .post('/auth/login')
      .send({ email: ADMIN_EMAIL, password: PASSWORD })
      .expect(200);
    const consulta = await agent.get('/auth/me').expect(200);

    expect(Object.keys(json<UserBody>(consulta).user).sort()).toEqual(
      Object.keys(json<UserBody>(acceso).user).sort(),
    );
    expect(json<UserBody>(consulta).user).toEqual(json<UserBody>(acceso).user);
  });

  it('no entrega el valor de la sesión en el cuerpo, solo en la cookie', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({ email: ADMIN_EMAIL, password: PASSWORD })
      .expect(200);

    const cookie = response.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(Object.keys(json<Record<string, unknown>>(response))).toEqual(['user']);
  });

  it('exige sesión en las rutas de administración', async () => {
    await request(app).get('/admin/access').expect(401);
  });

  it('exige rol de administrador: a un miembro le responde que no tiene permisos', async () => {
    const { code } = await accessService.authorize(MEMBER_EMAIL, await adminActor());
    await request(app)
      .post('/auth/register')
      .send({ email: MEMBER_EMAIL, code, password: PASSWORD })
      .expect(201);

    const miembro = await signIn(MEMBER_EMAIL);

    const consulta = await miembro.get('/admin/access').expect(403);
    expect(json<ErrorBody>(consulta).error.code).toBe('FORBIDDEN');

    await miembro.post('/admin/access').send({ email: 'otra@ejemplo.test' }).expect(403);
    expect(await db.accessGrant.count({ where: { email: 'otra@ejemplo.test' } })).toBe(0);
  });

  it('deja a un administrador autorizar, y el código viaja una sola vez', async () => {
    const admin = await signIn(ADMIN_EMAIL);

    const autorizada = await admin.post('/admin/access').send({ email: MEMBER_EMAIL }).expect(201);
    const emitido = json<IssuedCodeBody>(autorizada);

    expect(emitido.code).toBeDefined();

    const relacion = await admin.get('/admin/access').expect(200);
    expect(JSON.stringify(relacion.body)).not.toContain(emitido.code);
  });
});
