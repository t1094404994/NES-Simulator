import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import { GameStore, GameStoreError, coverContentType } from '@nes/db';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const SESSION_COOKIE = 'nes_admin';
const VISITOR_COOKIE = 'nes_vid';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
const VISITOR_MAX_AGE = 365 * 24 * 60 * 60;
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(serverDir, '../data'));
const SOURCE_DIR = path.resolve(process.env.SOURCE_DIR || path.join(serverDir, '../../../source'));

const store = new GameStore(DATA_DIR);
await store.ready();
const seeded = await store.seedFromDirectory(SOURCE_DIR);
const adminCreated = await store.ensureAdmin();

const app = Fastify({ logger: true, trustProxy: true });
app.log.info({ sourceDir: SOURCE_DIR, ...seeded, adminCreated }, 'seeded source games');

const origins = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

await app.register(cors, {
  origin: origins.includes('*') ? true : origins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'X-Nes-Visitor'],
  exposedHeaders: ['X-Total-Count'],
});

await app.register(cookie);

await app.register(multipart, {
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 2,
  },
});

app.setErrorHandler((error, _request, reply) => {
  if (error instanceof GameStoreError) {
    return reply.code(error.status).send({ error: error.message });
  }
  const known = error as { statusCode?: number; message?: string };
  const statusCode = typeof known.statusCode === 'number' ? known.statusCode : 500;
  return reply.code(statusCode).send({ error: known.message || 'internal error' });
});

function cookieOptions(request: FastifyRequest) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: request.protocol === 'https',
    path: '/',
  };
}

function readObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {};
  }
  return body as Record<string, unknown>;
}

async function requireAdmin(request: FastifyRequest) {
  const sessionId = request.cookies[SESSION_COOKIE];
  const user = sessionId ? await store.readSession(sessionId) : null;
  if (!user || user.role !== 'admin') {
    throw new GameStoreError('unauthorized', 401);
  }
  return user;
}

const USER_COOKIE = 'nes_user';
const loginAttempts = new Map<string, { count: number; reset: number }>();

function clientIp(request: FastifyRequest): string {
  return request.ip || 'local';
}

function assertLoginAllowed(request: FastifyRequest): void {
  const now = Date.now();
  const key = clientIp(request);
  const current = loginAttempts.get(key);
  if (!current || current.reset <= now) {
    loginAttempts.set(key, { count: 1, reset: now + 15 * 60 * 1000 });
    return;
  }
  current.count += 1;
  if (current.count > 8) {
    throw new GameStoreError('too many attempts', 429);
  }
}

async function requireUser(request: FastifyRequest) {
  const sessionId = request.cookies[USER_COOKIE];
  const user = sessionId ? await store.readSession(sessionId) : null;
  if (!user || user.role === 'admin') {
    throw new GameStoreError('unauthorized', 401);
  }
  return user;
}

function setUserCookie(request: FastifyRequest, reply: FastifyReply, sessionId: string): void {
  reply.setCookie(USER_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.protocol === 'https',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

function headerValue(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value) && value[0]) {
    return value[0];
  }
  return null;
}

function requestedVisitor(request: FastifyRequest): string | null {
  return request.cookies[VISITOR_COOKIE] || headerValue(request.headers['x-nes-visitor']);
}

function setVisitorCookie(request: FastifyRequest, reply: FastifyReply, visitorId: string) {
  reply.setCookie(VISITOR_COOKIE, visitorId, {
    ...cookieOptions(request),
    maxAge: VISITOR_MAX_AGE,
  });
}

const MEDIA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COVER_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.(jpg|png|webp|gif)$/i;
const ROM_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.nes$/i;
const LONG_CACHE = 'public, max-age=31536000, immutable';

function parseCoverFile(file: string): { id: string; ext: string } | null {
  const match = COVER_FILE.exec(file);
  if (!match || !MEDIA_ID.test(match[1])) {
    return null;
  }
  return { id: match[1], ext: match[2].toLowerCase() };
}

function parseRomFile(file: string): string | null {
  const match = ROM_FILE.exec(file);
  if (!match || !MEDIA_ID.test(match[1])) {
    return null;
  }
  return match[1];
}

async function revalidateGames() {
  const base = process.env.WEB_INTERNAL_BASE?.replace(/\/$/, '');
  const secret = process.env.REVALIDATE_SECRET;
  if (!base || !secret) {
    return;
  }
  try {
    const response = await fetch(`${base}/api/revalidate`, {
      method: 'POST',
      headers: { 'x-revalidate-secret': secret },
    });
    if (!response.ok) {
      app.log.warn({ status: response.status }, 'revalidate failed');
    }
  } catch (error) {
    app.log.warn({ err: error }, 'revalidate failed');
  }
}

app.get('/api/health', async () => ({ ok: true }));

app.get('/api/games', async (request, reply) => {
  const query = request.query as Record<string, string | undefined>;
  const page = Number(query.page || 0);
  const pageSize = Number(query.pageSize || 0);
  const result = await store.list({
    publishedOnly: true,
    q: query.q,
    category: query.category,
    featured: query.featured === '1',
    sort: query.sort,
    page: page > 0 ? page : undefined,
    pageSize: pageSize > 0 ? Math.min(pageSize, 100) : undefined,
  });
  reply.header('X-Total-Count', String(result.total));
  reply.header('Cache-Control', 'no-cache');
  return result.items;
});

app.get('/api/admin/games', async (request) => {
  await requireAdmin(request);
  const result = await store.list();
  return result.items;
});

app.get<{ Params: { id: string } }>('/api/games/:id', async (request) => {
  const game = await store.getByKey(request.params.id);
  if (!game || !game.published) {
    throw new GameStoreError('not found', 404);
  }
  return game;
});

app.get<{ Params: { id: string } }>('/api/games/:id/cover', async (request, reply) => {
  const cover = await store.readCover(request.params.id);
  if (!cover) {
    throw new GameStoreError('not found', 404);
  }
  return reply.header('Cache-Control', 'no-cache').type(coverContentType(cover.ext)).send(cover.data);
});

app.get<{ Params: { id: string } }>('/api/games/:id/rom', async (request, reply) => {
  const game = await store.get(request.params.id);
  if (!game?.published) {
    throw new GameStoreError('not found', 404);
  }
  const data = await store.readRom(request.params.id);
  if (!data) {
    throw new GameStoreError('not found', 404);
  }
  return reply
    .header('Cache-Control', LONG_CACHE)
    .header('Content-Disposition', `attachment; filename="${request.params.id}.nes"`)
    .type('application/octet-stream')
    .send(data);
});

app.get<{ Params: { file: string } }>('/covers/:file', async (request, reply) => {
  const parsed = parseCoverFile(request.params.file);
  if (!parsed) {
    throw new GameStoreError('not found', 404);
  }
  const data = await store.readCoverFile(parsed.id, parsed.ext);
  if (!data) {
    throw new GameStoreError('not found', 404);
  }
  return reply.header('Cache-Control', LONG_CACHE).type(coverContentType(parsed.ext)).send(data);
});

app.get<{ Params: { file: string } }>('/roms/:file', async (request, reply) => {
  const id = parseRomFile(request.params.file);
  if (!id) {
    throw new GameStoreError('not found', 404);
  }
  const game = await store.get(id);
  if (!game?.published) {
    throw new GameStoreError('not found', 404);
  }
  const data = await store.readRomFile(id);
  if (!data) {
    throw new GameStoreError('not found', 404);
  }
  return reply.header('Cache-Control', LONG_CACHE).type('application/octet-stream').send(data);
});

app.post('/api/track/visit', async (request, reply) => {
  const visitorId = await store.recordVisit(requestedVisitor(request));
  setVisitorCookie(request, reply, visitorId);
  return { ok: true, visitorId };
});

app.post('/api/track/play', async (request, reply) => {
  const body = readObject(request.body);
  const gameId = typeof body.gameId === 'string' ? body.gameId : '';
  const visitorId = await store.recordPlay(requestedVisitor(request), gameId);
  setVisitorCookie(request, reply, visitorId);
  return { ok: true, visitorId };
});

app.post('/api/admin/login', async (request, reply) => {
  assertLoginAllowed(request);
  const body = readObject(request.body);
  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const user = await store.authenticate(email, password);
  const sessionId = await store.createSession(user.id);
  reply.setCookie(SESSION_COOKIE, sessionId, {
    ...cookieOptions(request),
    maxAge: SESSION_MAX_AGE,
  });
  return { email: user.email, role: user.role };
});

app.post('/api/admin/logout', async (request, reply) => {
  const sessionId = request.cookies[SESSION_COOKIE];
  if (sessionId) {
    await store.deleteSession(sessionId);
  }
  reply.clearCookie(SESSION_COOKIE, cookieOptions(request));
  return { ok: true };
});

app.get('/api/admin/me', async (request) => {
  const user = await requireAdmin(request);
  return { email: user.email, role: user.role };
});

app.get('/api/admin/stats', async (request) => {
  await requireAdmin(request);
  return store.stats();
});

app.post('/api/admin/games', async (request, reply) => {
  await requireAdmin(request);

  let titleZh = '';
  let titleEn = '';
  let cover: { data: Buffer; mime: string } | null = null;
  let rom: Buffer | null = null;

  const parts = request.parts();
  for await (const part of parts) {
    if (part.type === 'file') {
      const data = await part.toBuffer();
      if (part.fieldname === 'cover') {
        cover = { data, mime: part.mimetype };
      } else if (part.fieldname === 'rom') {
        rom = data;
      }
    } else if (part.fieldname === 'titleZh') {
      titleZh = String(part.value || '');
    } else if (part.fieldname === 'titleEn') {
      titleEn = String(part.value || '');
    }
  }

  if (!cover || !rom) {
    throw new GameStoreError('cover and rom are required', 400);
  }
  const game = await store.create({ titleZh, titleEn, cover: cover.data, coverMime: cover.mime, rom });
  await revalidateGames();
  return reply.code(201).send(game);
});

app.put<{ Params: { id: string } }>('/api/admin/games/:id', async (request) => {
  await requireAdmin(request);
  const body = readObject(request.body);
  const titleZh = typeof body.titleZh === 'string' ? body.titleZh : '';
  const titleEn = typeof body.titleEn === 'string' ? body.titleEn : '';
  const game = await store.updateProfile(request.params.id, {
    titleZh,
    titleEn,
    description: typeof body.description === 'string' ? body.description : '',
    category: typeof body.category === 'string' ? body.category : '',
    published: body.published !== false,
    featured: body.featured === true,
  });
  await revalidateGames();
  return game;
});

app.put<{ Params: { id: string } }>('/api/admin/games/:id/rom', async (request, reply) => {
  await requireAdmin(request);
  const file = await request.file();
  if (!file || file.fieldname !== 'rom') {
    throw new GameStoreError('rom is required', 400);
  }
  await store.replaceRom(request.params.id, await file.toBuffer());
  await revalidateGames();
  return reply.code(204).send();
});

app.post('/api/admin/password', async (request) => {
  const user = await requireAdmin(request);
  const body = readObject(request.body);
  const current = typeof body.current === 'string' ? body.current : '';
  const next = typeof body.next === 'string' ? body.next : '';
  await store.changePassword(user.id, current, next);
  return { ok: true };
});

app.post('/api/auth/register', async (request, reply) => {
  assertLoginAllowed(request);
  const body = readObject(request.body);
  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const user = await store.registerPlayer(email, password);
  setUserCookie(request, reply, await store.createSession(user.id));
  return { email: user.email };
});

app.post('/api/auth/login', async (request, reply) => {
  assertLoginAllowed(request);
  const body = readObject(request.body);
  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const user = await store.authenticatePlayer(email, password);
  setUserCookie(request, reply, await store.createSession(user.id));
  return { email: user.email };
});

app.post('/api/auth/logout', async (request, reply) => {
  const sessionId = request.cookies[USER_COOKIE];
  if (sessionId) await store.deleteSession(sessionId);
  reply.clearCookie(USER_COOKIE, { path: '/' });
  return { ok: true };
});

app.get('/api/auth/me', async (request) => {
  const user = await requireUser(request);
  return { email: user.email };
});

app.get('/api/me/favorites', async (request) => {
  const user = await requireUser(request);
  return store.listFavorites(user.id);
});

app.put('/api/me/favorites', async (request) => {
  const user = await requireUser(request);
  const body = request.body;
  const ids = Array.isArray(body) ? body.filter((id): id is string => typeof id === 'string') : [];
  return store.setFavorites(user.id, ids);
});

app.get('/api/me/states', async (request) => {
  const user = await requireUser(request);
  const query = request.query as { romKey?: string; slot?: string };
  const slot = Number(query.slot || 0);
  const bytes = query.romKey ? await store.readCloudState(user.id, query.romKey, slot) : null;
  if (!bytes) throw new GameStoreError('not found', 404);
  return { bytes: bytes.toString('base64') };
});

app.put('/api/me/states', async (request) => {
  const user = await requireUser(request);
  const body = readObject(request.body);
  const romKey = typeof body.romKey === 'string' ? body.romKey : '';
  const slot = typeof body.slot === 'number' ? body.slot : Number(body.slot);
  const encoded = typeof body.bytes === 'string' ? body.bytes : '';
  await store.writeCloudState(user.id, romKey, slot, Buffer.from(encoded, 'base64'));
  return { ok: true };
});

app.put<{ Params: { id: string } }>('/api/admin/games/:id/cover', async (request) => {
  await requireAdmin(request);
  const file = await request.file();
  if (!file || file.fieldname !== 'cover') {
    throw new GameStoreError('cover is required', 400);
  }
  const data = await file.toBuffer();
  const game = await store.updateCover(request.params.id, data, file.mimetype);
  await revalidateGames();
  return game;
});

app.delete<{ Params: { id: string } }>('/api/admin/games/:id', async (request, reply) => {
  await requireAdmin(request);
  await store.remove(request.params.id);
  await revalidateGames();
  return reply.code(204).send();
});

if (seeded.inserted > 0 || seeded.updated > 0) {
  await revalidateGames();
}

await app.listen({ port: PORT, host: HOST });
