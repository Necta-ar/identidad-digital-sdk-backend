import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import {
  type CreateSessionParams,
  IdentityAuthenticationError,
  IdentityClient,
  IdentityConnectionError,
  IdentityError,
  IdentityServerError,
  IdentityTimeoutError,
  IdentityValidationError,
} from '../src';

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function makeClient(fetch: typeof globalThis.fetch, maxRetries = 2) {
  return new IdentityClient({
    apiKey: 'test-key',
    baseUrl: 'https://api.test',
    fetch,
    maxRetries,
  });
}

const documentParams = {
  document_number: '20123456789',
  document_type: 'CUIL',
  gender: 'F',
} as const;

const registerParams = {
  ...documentParams,
  operation: 'register',
  redirect_url: 'https://cliente/callback',
  user_id: '3f0c1f0e-6a0b-4c55-9d5e-0d6b1f0a7c11',
} as const;

/** Servidor HTTP real, para probar fallas mientras se lee el cuerpo. */
async function withServer(
  handler: RequestListener,
  run: (client: IdentityClient) => Promise<void>,
  maxRetries = 0,
) {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    await run(new IdentityClient({ apiKey: 'k', baseUrl: `http://127.0.0.1:${port}`, maxRetries }));
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('IdentityClient', () => {
  it('crea una sesión con la API key y agrega el prefijo /api/v1', async () => {
    const fetch = vi.fn().mockResolvedValue(json(201, { verification_url: 'https://front/x' }));
    const client = makeClient(fetch);

    const res = await client.sessions.create(registerParams);

    expect(res.verification_url).toBe('https://front/x');
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe('https://api.test/api/v1/identity/sessions');
    expect(init.method).toBe('POST');
    expect(init.headers['x-idram-api-key']).toBe('test-key');
    expect(JSON.parse(init.body)).toEqual(registerParams);
  });

  it('consulta el estado de un usuario', async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { enrolled: true, enrolled_at: '2026-11-01T00:00:00.000Z', identified: false, identified_at: null }));
    const params = {
      document_number: '20123456789',
      document_type: 'CUIL',
      user_id: '3f0c1f0e-6a0b-4c55-9d5e-0d6b1f0a7c11',
    } as const;
    const status = await makeClient(fetch).users.status(params);
    expect(status.enrolled).toBe(true);
    expect(status.identified).toBe(false);
    expect(String(fetch.mock.calls[0]![0])).toBe('https://api.test/api/v1/identity/users/status');
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual(params);
  });

  it('genera un link de subida de nivel', async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { link: 'https://kc/realms/r/level-up/anses/start?client_id=c' }));
    const res = await makeClient(fetch).levelUp.createLink({
      provider: 'ANSES',
      redirect_url: 'https://cliente/callback',
    });
    expect(res.link).toContain('/level-up/anses/start');
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe('https://api.test/api/v1/identity/level-up');
    expect(init.method).toBe('POST');
    expect(init.headers['x-idram-api-key']).toBe('test-key');
    expect(JSON.parse(init.body)).toEqual({ provider: 'ANSES', redirect_url: 'https://cliente/callback' });
  });

  it('conserva el mensaje del formato de error de la API', async () => {
    const fail = (message: unknown) =>
      makeClient(
        vi.fn().mockResolvedValue(
          json(400, { error: { name: 'BadRequestError', message, timestamp: 't', path: '/api/v1/identity/sessions' } }),
        ),
      ).sessions.create(registerParams);
    await expect(fail('gender is required')).rejects.toThrow('gender is required');
    const err = await fail(['user_id must be a UUID', 'gender must be valid']).catch((e) => e);
    expect(err).toBeInstanceOf(IdentityValidationError);
    expect(err.message).toBe('user_id must be a UUID; gender must be valid');
    // Sin message utilizable queda el status.
    await expect(fail(undefined)).rejects.toThrow('HTTP 400');
  });

  it('mapea los errores de NestJS a clases tipadas', async () => {
    const fetch = vi.fn().mockResolvedValue(
      json(400, { statusCode: 400, message: ['operation must be a valid enum value'], error: 'Bad Request' }),
    );
    const err = await makeClient(fetch).sessions.create(registerParams).catch((e) => e);
    expect(err).toBeInstanceOf(IdentityValidationError);
    expect(err.status).toBe(400);
    expect(err.message).toContain('operation');
  });

  it('no reintenta 401', async () => {
    const fetch = vi.fn().mockResolvedValue(json(401, { statusCode: 401, message: 'No autorizado' }));
    await expect(makeClient(fetch).sessions.get('id')).rejects.toBeInstanceOf(IdentityAuthenticationError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reintenta lecturas ante 503', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(503, { message: 'down' }, { 'retry-after': '0' }))
      .mockResolvedValueOnce(json(200, { id: 'abc', status: 'completed' }));
    const session = await makeClient(fetch).sessions.get('abc');
    expect(session.status).toBe('completed');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('no reintenta la creación de sesiones', async () => {
    const fetch = vi.fn().mockResolvedValue(json(503, { message: 'down' }, { 'retry-after': '0' }));
    await expect(
      makeClient(fetch).sessions.create({ ...documentParams, operation: 'identify', redirect_url: 'https://x' }),
    ).rejects.toBeInstanceOf(IdentityServerError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('respeta un sub-path en baseUrl', async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { id: 'abc' }));
    const client = new IdentityClient({ apiKey: 'k', baseUrl: 'https://host/identidad/', fetch });
    await client.sessions.get('abc');
    expect(String(fetch.mock.calls[0]![0])).toBe('https://host/identidad/api/v1/identity/sessions/abc');
  });

  it('rechaza baseUrl con la versión incluida', () => {
    expect(() => new IdentityClient({ apiKey: 'k', baseUrl: 'https://host/api/v1' })).toThrow(/no debe incluir/);
    expect(() => new IdentityClient({ apiKey: 'k', baseUrl: 'no-es-url' })).toThrow(/URL válida/);
  });

  it('exige apiKey y baseUrl', () => {
    expect(() => new IdentityClient({ apiKey: '', baseUrl: 'https://x' })).toThrow(/apiKey/);
    expect(() => new IdentityClient({ apiKey: 'k', baseUrl: '' })).toThrow(/baseUrl/);
  });
});

describe('IdentityClient.ping', () => {
  it('calls /livez at the server root without the API key', async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { status: 'OK', timestamp: '2026-12-03T00:00:00.000Z' }));
    const res = await makeClient(fetch).ping();

    expect(res.status).toBe('OK');
    expect(res.timestamp).toBe('2026-12-03T00:00:00.000Z');
    expect(res.latencyMs).toBeGreaterThanOrEqual(0);
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe('https://api.test/livez');
    expect(init.method).toBe('GET');
    expect(init.headers['x-idram-api-key']).toBeUndefined();
  });

  it('keeps a sub-path in baseUrl', async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { status: 'OK', timestamp: 'now' }));
    await new IdentityClient({ apiKey: 'k', baseUrl: 'https://host/identidad/', fetch }).ping();
    expect(String(fetch.mock.calls[0]![0])).toBe('https://host/identidad/livez');
  });

  it('does not retry and throws a typed error when the server is down', async () => {
    const fetch = vi.fn().mockResolvedValue(json(503, { message: 'down' }, { 'retry-after': '0' }));
    await expect(makeClient(fetch).ping()).rejects.toBeInstanceOf(IdentityServerError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('throws IdentityConnectionError when the server is unreachable', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    await expect(makeClient(fetch).ping()).rejects.toBeInstanceOf(IdentityConnectionError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not make any request when the client is created', () => {
    const fetch = vi.fn();
    makeClient(fetch);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('lectura de la respuesta', () => {
  it('lanza IdentityTimeoutError si el timeout ocurre leyendo el cuerpo', async () => {
    await withServer(
      (_req, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.write('{"id":');
      },
      async (client) => {
        await expect(client.sessions.get('abc', { timeoutMs: 200 })).rejects.toBeInstanceOf(IdentityTimeoutError);
      },
    );
  });

  it('reintenta lecturas si la conexión se corta en el cuerpo', async () => {
    let calls = 0;
    await withServer(
      (_req, res) => {
        calls++;
        res.writeHead(200, { 'content-type': 'application/json' });
        if (calls > 1) return void res.end('{"id":"abc"}');
        res.write('{"id":', () => res.destroy());
      },
      async (client) => {
        expect((await client.sessions.get('abc')).id).toBe('abc');
        expect(calls).toBe(2);
      },
      1,
    );
  });

  it('no reintenta la creación si la conexión se corta en el cuerpo', async () => {
    let calls = 0;
    await withServer(
      (_req, res) => {
        calls++;
        res.writeHead(201, { 'content-type': 'application/json' });
        res.write('{"id":', () => res.destroy());
      },
      async (client) => {
        await expect(client.sessions.create(registerParams)).rejects.toBeInstanceOf(IdentityConnectionError);
        expect(calls).toBe(1);
      },
      2,
    );
  });

  it('lanza IdentityError si un 200 no trae JSON', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('<html>', { status: 200 }));
    const err = await makeClient(fetch).sessions.get('abc').catch((e) => e);
    expect(err).toBeInstanceOf(IdentityError);
    expect(err.message).toContain('no es JSON');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

// Los `@ts-expect-error` los verifica `npm run typecheck`, no vitest.
describe('tipos de CreateSessionParams', () => {
  it('exige los campos de cada operación', () => {
    const redirect_url = 'https://x';
    const valid: CreateSessionParams[] = [
      registerParams,
      { ...documentParams, operation: 'identify', redirect_url },
      { operation: 'recognition', recognition_mode: 'face', redirect_url },
      { operation: 'recognition', recognition_mode: 'image', redirect_url },
      { ...documentParams, operation: 'recognition', recognition_mode: 'identity', redirect_url },
    ];
    const invalid: CreateSessionParams[] = [
      // @ts-expect-error register sin user_id
      { ...documentParams, operation: 'register', redirect_url },
      // @ts-expect-error identify sin documento
      { operation: 'identify', redirect_url },
      // @ts-expect-error recognition sin recognition_mode
      { operation: 'recognition', redirect_url },
      // @ts-expect-error modo identity sin documento
      { operation: 'recognition', recognition_mode: 'identity', redirect_url },
    ];
    expect(valid).toHaveLength(5);
    expect(invalid).toHaveLength(4);
  });
});
