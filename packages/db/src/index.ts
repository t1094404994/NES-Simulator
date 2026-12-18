import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { slugifyEnglishName, toGameItem, type AdminStats, type GameItem } from '@nes/shared';
import { PrismaClient } from '../generated/prisma/client';
import { migrateDatabase } from './migrate';
import { hashPassword, verifyPassword } from './password';
import {
  coverFilePath,
  ensureMediaDirs,
  fileExists,
  readCoverFile,
  readRomFile,
  removeCoverFile,
  removeGameMedia,
  romFilePath,
  writeCoverFile,
  writeRomFile,
} from './media';
import { resolveStoredNames } from './names';
import { seedSourceGames, type SeedResult } from './seed';

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'txz@nes.com';
const ADMIN_ROLE = 'admin';
const PLAYER_ROLE = 'player';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const gameSelect = {
  id: true,
  title: true,
  titleZh: true,
  titleEn: true,
  slug: true,
  coverExt: true,
  coverRev: true,
  description: true,
  category: true,
  published: true,
  featured: true,
  createdAt: true,
  updatedAt: true,
} as const;

const COVER_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export class GameStoreError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface StoredGame extends GameItem {
  coverExt: string | null;
}

export function detectCoverExt(mime: string, data: Buffer): string | null {
  if (COVER_TYPES[mime]) {
    return COVER_TYPES[mime];
  }
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'jpg';
  }
  if (data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    return 'png';
  }
  if (data.length >= 6 && data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46) {
    return 'gif';
  }
  if (
    data.length >= 12 &&
    data.subarray(0, 4).toString() === 'RIFF' &&
    data.subarray(8, 12).toString() === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export function coverContentType(ext: string): string {
  return Object.entries(COVER_TYPES).find(([, value]) => value === ext)?.[0] || 'application/octet-stream';
}

export function isInesRom(data: Buffer): boolean {
  return data.length >= 16 && data[0] === 0x4e && data[1] === 0x45 && data[2] === 0x53 && data[3] === 0x1a;
}

export interface SessionUser {
  id: string;
  email: string;
  role: string;
}

function shanghaiDay(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function isUniqueError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2002';
}

function toStored(row: {
  id: string;
  title: string;
  titleZh: string;
  titleEn: string;
  slug: string | null;
  coverExt: string | null;
  coverRev: number;
  description: string;
  category: string;
  published: boolean;
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
}): StoredGame {
  return {
    ...toGameItem({
      id: row.id,
      title: row.title,
      titleZh: row.titleZh,
      titleEn: row.titleEn,
      slug: row.slug,
      createdAt: row.createdAt.getTime(),
      updatedAt: row.updatedAt.getTime(),
      coverExt: row.coverExt,
      coverRev: row.coverRev,
      description: row.description,
      category: row.category,
      published: row.published,
      featured: row.featured,
    }),
    coverExt: row.coverExt,
  };
}

/** Prisma + SQLite。封面和 ROM 放在数据目录的文件里。 */
export class GameStore {
  private prisma: PrismaClient | null = null;
  readonly databaseUrl: string;

  constructor(private readonly dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.databaseUrl = process.env.DATABASE_URL || `file:${path.join(dataDir, 'games.db')}`;
  }

  async ready(): Promise<void> {
    await migrateDatabase(this.databaseUrl, this.dataDir);
    this.prisma = new PrismaClient({
      adapter: new PrismaBetterSqlite3({ url: this.databaseUrl }),
    });
    await ensureMediaDirs(this.dataDir);
    await this.exportMedia();
    await this.backfillPlayStats();
    await this.backfillNames();
  }

  private db(): PrismaClient {
    if (!this.prisma) {
      throw new GameStoreError('store is not ready', 500);
    }
    return this.prisma;
  }

  async seedFromDirectory(sourceDir: string): Promise<SeedResult> {
    return seedSourceGames(this.db(), sourceDir, this.dataDir);
  }

  async list(options: {
    publishedOnly?: boolean;
    q?: string;
    category?: string;
    featured?: boolean;
    sort?: string;
    page?: number;
    pageSize?: number;
  } = {}): Promise<{ items: StoredGame[]; total: number }> {
    const rows = await this.db().game.findMany({
      orderBy: { createdAt: 'desc' },
      select: { ...gameSelect, lastPlayedAt: true },
    });
    const plays = await this.db().playDaily.groupBy({ by: ['gameId'], _sum: { plays: true } });
    const playCount = new Map(plays.map((row) => [row.gameId, row._sum.plays ?? 0]));
    const needle = options.q?.trim().toLocaleLowerCase() ?? '';
    let items = rows.map(toStored).filter((game) => {
      if (options.publishedOnly && !game.published) return false;
      if (options.featured && !game.featured) return false;
      if (options.category && game.category !== options.category) return false;
      if (!needle) return true;
      return `${game.title} ${game.titleZh} ${game.titleEn} ${game.category}`.toLocaleLowerCase().includes(needle);
    });
    if (options.sort === 'popular') {
      items.sort((left, right) => (playCount.get(right.id) ?? 0) - (playCount.get(left.id) ?? 0));
    } else if (options.sort === 'title') {
      items.sort((left, right) => left.title.localeCompare(right.title, 'zh'));
    } else if (options.sort === 'recent') {
      const played = new Map(rows.map((row) => [row.id, row.lastPlayedAt?.getTime() ?? 0]));
      items.sort((left, right) => (played.get(right.id) ?? 0) - (played.get(left.id) ?? 0));
    }
    const total = items.length;
    if (options.page && options.pageSize) {
      const start = (options.page - 1) * options.pageSize;
      items = items.slice(start, start + options.pageSize);
    }
    return { items, total };
  }

  async get(id: string): Promise<StoredGame | null> {
    this.assertId(id);
    const row = await this.db().game.findUnique({
      where: { id },
      select: gameSelect,
    });
    return row ? toStored(row) : null;
  }

  async getByKey(key: string): Promise<StoredGame | null> {
    if (ID_RE.test(key)) {
      return this.get(key);
    }
    if (!SLUG_RE.test(key)) {
      return null;
    }
    const row = await this.db().game.findUnique({
      where: { slug: key },
      select: gameSelect,
    });
    return row ? toStored(row) : null;
  }

  async readCover(id: string): Promise<{ ext: string; data: Buffer } | null> {
    this.assertId(id);
    const row = await this.db().game.findUnique({
      where: { id },
      select: { coverExt: true },
    });
    if (!row?.coverExt) {
      return null;
    }
    const data = await readCoverFile(this.dataDir, id, row.coverExt);
    return data ? { ext: row.coverExt, data } : null;
  }

  async readRom(id: string): Promise<Buffer | null> {
    this.assertId(id);
    return readRomFile(this.dataDir, id);
  }

  async readCoverFile(id: string, ext: string): Promise<Buffer | null> {
    this.assertId(id);
    return readCoverFile(this.dataDir, id, ext);
  }

  async readRomFile(id: string): Promise<Buffer | null> {
    this.assertId(id);
    return readRomFile(this.dataDir, id);
  }

  async create(input: {
    titleZh: string;
    titleEn: string;
    cover: Buffer;
    coverMime: string;
    rom: Buffer;
  }): Promise<StoredGame> {
    const names = this.normalizeNames(input.titleZh, input.titleEn);
    const slug = await this.allocateSlug(names.titleEn, null);
    const coverExt = detectCoverExt(input.coverMime, input.cover);
    if (!coverExt) {
      throw new GameStoreError('cover must be jpg, png, webp, or gif', 400);
    }
    if (!isInesRom(input.rom)) {
      throw new GameStoreError('rom is not an iNES file', 400);
    }

    const id = randomUUID();
    await writeRomFile(this.dataDir, id, input.rom);
    await writeCoverFile(this.dataDir, id, coverExt, input.cover);
    try {
      await this.db().game.create({
        data: {
          id,
          title: names.title,
          titleZh: names.titleZh,
          titleEn: names.titleEn,
          slug,
          coverExt,
          coverRev: 1,
        },
      });
    } catch (error) {
      await removeGameMedia(this.dataDir, id);
      if (isUniqueError(error)) {
        throw new GameStoreError('English name is already used', 400);
      }
      throw error;
    }
    const created = await this.get(id);
    if (!created) {
      throw new GameStoreError('failed to save game', 500);
    }
    return created;
  }

  async remove(id: string): Promise<StoredGame> {
    const game = await this.get(id);
    if (!game) {
      throw new GameStoreError('not found', 404);
    }
    await this.db().game.delete({ where: { id } });
    await removeGameMedia(this.dataDir, id);
    return game;
  }

  async updateCover(id: string, cover: Buffer, coverMime: string): Promise<StoredGame> {
    const game = await this.get(id);
    if (!game) {
      throw new GameStoreError('not found', 404);
    }
    const coverExt = detectCoverExt(coverMime, cover);
    if (!coverExt) {
      throw new GameStoreError('cover must be jpg, png, webp, or gif', 400);
    }
    await writeCoverFile(this.dataDir, id, coverExt, cover);
    if (game.coverExt && game.coverExt !== coverExt) {
      await removeCoverFile(this.dataDir, id, game.coverExt);
    }
    await this.db().game.update({
      where: { id },
      data: { cover: null, coverExt, coverRev: { increment: 1 } },
    });
    const updated = await this.get(id);
    if (!updated) {
      throw new GameStoreError('failed to save game', 500);
    }
    return updated;
  }

  async updateNames(id: string, titleZh: string, titleEn: string): Promise<StoredGame> {
    const game = await this.get(id);
    if (!game) {
      throw new GameStoreError('not found', 404);
    }
    const names = this.normalizeNames(titleZh, titleEn);
    const slug = await this.allocateSlug(names.titleEn, id);
    try {
      await this.db().game.update({
        where: { id },
        data: {
          title: names.title,
          titleZh: names.titleZh,
          titleEn: names.titleEn,
          slug,
        },
      });
    } catch (error) {
      if (isUniqueError(error)) {
        throw new GameStoreError('English name is already used', 400);
      }
      throw error;
    }
    const updated = await this.get(id);
    if (!updated) {
      throw new GameStoreError('failed to save game', 500);
    }
    return updated;
  }

  async updateProfile(id: string, input: {
    titleZh: string;
    titleEn: string;
    description: string;
    category: string;
    published: boolean;
    featured: boolean;
  }): Promise<StoredGame> {
    const named = await this.updateNames(id, input.titleZh, input.titleEn);
    await this.db().game.update({
      where: { id: named.id },
      data: {
        description: input.description.slice(0, 2000),
        category: input.category.slice(0, 40),
        published: input.published,
        featured: input.featured,
      },
    });
    const updated = await this.get(named.id);
    if (!updated) throw new GameStoreError('failed to save game', 500);
    return updated;
  }

  async replaceRom(id: string, rom: Buffer): Promise<void> {
    this.assertId(id);
    if (!isInesRom(rom)) throw new GameStoreError('rom is not an iNES file', 400);
    const existing = await this.get(id);
    if (!existing) throw new GameStoreError('not found', 404);
    await writeRomFile(this.dataDir, id, rom);
  }

  async changePassword(userId: string, current: string, next: string): Promise<void> {
    if (next.length < 8) throw new GameStoreError('password must be at least 8 characters', 400);
    const user = await this.db().user.findUnique({ where: { id: userId } });
    if (!user || !(await verifyPassword(current, user.passwordHash))) {
      throw new GameStoreError('unauthorized', 401);
    }
    await this.db().user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(next) },
    });
  }

  async registerPlayer(email: string, password: string): Promise<SessionUser> {
    const normalized = email.trim().toLowerCase();
    if (!normalized.includes('@') || password.length < 8) {
      throw new GameStoreError('email and an 8 character password are required', 400);
    }
    try {
      const user = await this.db().user.create({
        data: {
          id: randomUUID(),
          email: normalized,
          passwordHash: await hashPassword(password),
          role: PLAYER_ROLE,
        },
      });
      return { id: user.id, email: user.email, role: user.role };
    } catch (error) {
      if (isUniqueError(error)) throw new GameStoreError('email is already used', 400);
      throw error;
    }
  }

  async authenticatePlayer(email: string, password: string): Promise<SessionUser> {
    const normalized = email.trim().toLowerCase();
    const user = await this.db().user.findUnique({ where: { email: normalized } });
    if (!user || user.role === ADMIN_ROLE || !(await verifyPassword(password, user.passwordHash))) {
      throw new GameStoreError('unauthorized', 401);
    }
    return { id: user.id, email: user.email, role: user.role };
  }

  async listFavorites(userId: string): Promise<string[]> {
    const rows = await this.db().favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { gameId: true },
    });
    return rows.map((row) => row.gameId);
  }

  async setFavorites(userId: string, gameIds: string[]): Promise<string[]> {
    const unique = [...new Set(gameIds.filter((id) => ID_RE.test(id)))].slice(0, 200);
    const existing = unique.length
      ? await this.db().game.findMany({ where: { id: { in: unique } }, select: { id: true } })
      : [];
    const known = existing.map((row) => row.id);
    await this.db().favorite.deleteMany({ where: { userId } });
    if (known.length) {
      await this.db().favorite.createMany({
        data: known.map((gameId) => ({ userId, gameId })),
      });
    }
    return known;
  }

  async readCloudState(userId: string, romKey: string, slot: number): Promise<Buffer | null> {
    const row = await this.db().cloudState.findUnique({
      where: { userId_romKey_slot: { userId, romKey, slot } },
    });
    return row ? Buffer.from(row.bytes) : null;
  }

  async writeCloudState(userId: string, romKey: string, slot: number, bytes: Buffer): Promise<void> {
    if (slot < 1 || slot > 3 || bytes.length > 262144 || romKey.length > 80) {
      throw new GameStoreError('invalid state', 400);
    }
    const payload = Uint8Array.from(bytes);
    await this.db().cloudState.upsert({
      where: { userId_romKey_slot: { userId, romKey, slot } },
      create: { userId, romKey, slot, bytes: payload },
      update: { bytes: payload },
    });
  }

  /** 没有默认管理员时写入一次。已存在则保留现有密码。 */
  async ensureAdmin(): Promise<boolean> {
    const existing = await this.db().user.findUnique({
      where: { email: DEFAULT_ADMIN_EMAIL },
      select: { id: true },
    });
    if (existing) {
      return false;
    }
    const generated = !process.env.ADMIN_PASSWORD;
    const password = process.env.ADMIN_PASSWORD || randomBytes(18).toString('base64url');
    try {
      await this.db().user.create({
        data: {
          id: randomUUID(),
          email: DEFAULT_ADMIN_EMAIL,
          passwordHash: await hashPassword(password),
          role: ADMIN_ROLE,
        },
      });
      if (generated) {
        console.info(`Created admin ${DEFAULT_ADMIN_EMAIL}. One-time password: ${password}`);
      }
      return true;
    } catch (error) {
      if (isUniqueError(error)) {
        return false;
      }
      throw error;
    }
  }

  async authenticate(email: string, password: string): Promise<SessionUser> {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) {
      throw new GameStoreError('unauthorized', 401);
    }
    const user = await this.db().user.findUnique({ where: { email: normalized } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new GameStoreError('unauthorized', 401);
    }
    if (user.role !== ADMIN_ROLE) {
      throw new GameStoreError('forbidden', 403);
    }
    return { id: user.id, email: user.email, role: user.role };
  }

  async createSession(userId: string): Promise<string> {
    const id = randomUUID();
    await this.db().session.create({
      data: {
        id,
        userId,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });
    return id;
  }

  async readSession(id: string): Promise<SessionUser | null> {
    if (!ID_RE.test(id)) {
      return null;
    }
    const session = await this.db().session.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!session) {
      return null;
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.db().session.deleteMany({ where: { id } });
      return null;
    }
    return { id: session.user.id, email: session.user.email, role: session.user.role };
  }

  async deleteSession(id: string): Promise<void> {
    if (!ID_RE.test(id)) {
      return;
    }
    await this.db().session.deleteMany({ where: { id } });
  }

  /** 同一浏览器在上海时区的同一天只计一次访问。返回应写回的访客 id。 */
  async recordVisit(visitorId: string | null): Promise<string> {
    const id = await this.ensureVisitor(visitorId);
    const day = shanghaiDay();
    await this.db().visit.upsert({
      where: { visitorId_day: { visitorId: id, day } },
      create: { id: randomUUID(), visitorId: id, day },
      update: {},
    });
    await this.db().visitor.update({
      where: { id },
      data: { lastSeen: new Date() },
    });
    return id;
  }

  /** 成功打开一款游戏记一次游玩。返回应写回的访客 id。 */
  async recordPlay(visitorId: string | null, gameId: string): Promise<string> {
    this.assertId(gameId);
    const game = await this.get(gameId);
    if (!game) {
      throw new GameStoreError('not found', 404);
    }
    const id = await this.recordVisit(visitorId);
    const day = shanghaiDay();
    await this.db().playDaily.upsert({
      where: { gameId_day: { gameId, day } },
      create: { gameId, day, plays: 1 },
      update: { plays: { increment: 1 } },
    });
    try {
      await this.db().gamePlayer.create({ data: { gameId, visitorId: id } });
    } catch (error) {
      if (!isUniqueError(error)) {
        throw error;
      }
    }
    await this.db().game.update({
      where: { id: gameId },
      data: { lastPlayedAt: new Date() },
    });
    return id;
  }

  async stats(): Promise<AdminStats> {
    const day = shanghaiDay();
    const [totalVisitors, todayVisits, playSum, games, grouped, playerGroups] = await Promise.all([
      this.db().visitor.count(),
      this.db().visit.count({ where: { day } }),
      this.db().playDaily.aggregate({ _sum: { plays: true } }),
      this.db().game.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          ...gameSelect,
          lastPlayedAt: true,
        },
      }),
      this.db().playDaily.groupBy({
        by: ['gameId'],
        _sum: { plays: true },
      }),
      this.db().gamePlayer.groupBy({
        by: ['gameId'],
        _count: { visitorId: true },
      }),
    ]);
    const playsByGame = new Map(grouped.map((row) => [row.gameId, row._sum.plays ?? 0]));
    const playersByGame = new Map(playerGroups.map((row) => [row.gameId, row._count.visitorId]));
    const gameStats = games
      .map((game) => {
        const stored = toStored(game);
        return {
          id: game.id,
          title: game.title,
          coverUrl: stored.coverUrl,
          plays: playsByGame.get(game.id) ?? 0,
          players: playersByGame.get(game.id) ?? 0,
          lastPlayedAt: game.lastPlayedAt ? game.lastPlayedAt.getTime() : null,
        };
      })
      .sort((left, right) => right.plays - left.plays || left.title.localeCompare(right.title, 'zh'));
    const dailyVisits = await this.db().visit.groupBy({ by: ['day'], _count: { id: true } });
    const dailyPlays = await this.db().playDaily.groupBy({ by: ['day'], _sum: { plays: true } });
    const days = Array.from({ length: 14 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (13 - index));
      return shanghaiDay(date);
    });
    const visitByDay = new Map(dailyVisits.map((row) => [row.day, row._count.id]));
    const playByDay = new Map(dailyPlays.map((row) => [row.day, row._sum.plays ?? 0]));
    return {
      visitors: { total: totalVisitors, today: todayVisits },
      plays: { total: playSum._sum.plays ?? 0 },
      daily: days.map((day) => ({
        day,
        visits: visitByDay.get(day) ?? 0,
        plays: playByDay.get(day) ?? 0,
      })),
      games: games.length,
      gameStats,
    };
  }

  private async exportMedia(): Promise<void> {
    const rows = await this.db().game.findMany({
      select: { id: true, cover: true, coverExt: true, coverRev: true, rom: true },
    });
    for (const row of rows) {
      if (row.cover && row.coverExt && !(await fileExists(coverFilePath(this.dataDir, row.id, row.coverExt)))) {
        await writeCoverFile(this.dataDir, row.id, row.coverExt, Buffer.from(row.cover));
      }
      if (row.rom && row.rom.byteLength > 0 && !(await fileExists(romFilePath(this.dataDir, row.id)))) {
        await writeRomFile(this.dataDir, row.id, Buffer.from(row.rom));
      }
      const coverOnDisk = Boolean(row.coverExt) && await fileExists(coverFilePath(this.dataDir, row.id, row.coverExt!));
      const romOnDisk = await fileExists(romFilePath(this.dataDir, row.id));
      const nextRev = row.coverRev === 0 && coverOnDisk ? 1 : row.coverRev;
      const clearCover = Boolean(row.cover) && coverOnDisk;
      const clearRom = Boolean(row.rom && row.rom.byteLength > 0) && romOnDisk;
      if (!clearCover && !clearRom && nextRev === row.coverRev) {
        continue;
      }
      await this.db().game.update({
        where: { id: row.id },
        data: {
          cover: clearCover ? null : undefined,
          rom: clearRom ? null : undefined,
          coverRev: nextRev,
        },
      });
    }
  }

  /** 只在汇总表还是空的、且旧 Play 表有记录时回填一次。 */
  private async backfillPlayStats(): Promise<void> {
    const [daily, playCount] = await Promise.all([
      this.db().playDaily.count(),
      this.db().play.count(),
    ]);
    if (daily > 0 || playCount === 0) {
      return;
    }
    const rows = await this.db().play.findMany({
      select: { gameId: true, visitorId: true, createdAt: true },
    });
    const byDay = new Map<string, { gameId: string; day: string; plays: number }>();
    const players = new Map<string, { gameId: string; visitorId: string }>();
    const lastPlayed = new Map<string, Date>();
    for (const row of rows) {
      const day = shanghaiDay(row.createdAt);
      const dayKey = `${row.gameId}\0${day}`;
      const bucket = byDay.get(dayKey);
      if (bucket) {
        bucket.plays += 1;
      } else {
        byDay.set(dayKey, { gameId: row.gameId, day, plays: 1 });
      }
      if (row.visitorId) {
        players.set(`${row.gameId}\0${row.visitorId}`, { gameId: row.gameId, visitorId: row.visitorId });
      }
      const previous = lastPlayed.get(row.gameId);
      if (!previous || row.createdAt > previous) {
        lastPlayed.set(row.gameId, row.createdAt);
      }
    }
    const dailyRows = [...byDay.values()];
    const playerRows = [...players.values()];
    for (let index = 0; index < dailyRows.length; index += 200) {
      await this.db().playDaily.createMany({ data: dailyRows.slice(index, index + 200) });
    }
    for (let index = 0; index < playerRows.length; index += 200) {
      await this.db().gamePlayer.createMany({ data: playerRows.slice(index, index + 200) });
    }
    await Promise.all([...lastPlayed.entries()].map(([id, lastPlayedAt]) => this.db().game.update({
      where: { id },
      data: { lastPlayedAt },
    })));
  }

  private async ensureVisitor(visitorId: string | null): Promise<string> {
    if (visitorId && ID_RE.test(visitorId)) {
      const existing = await this.db().visitor.findUnique({
        where: { id: visitorId },
        select: { id: true },
      });
      if (existing) {
        return existing.id;
      }
      try {
        await this.db().visitor.create({
          data: { id: visitorId, lastSeen: new Date() },
        });
        return visitorId;
      } catch (error) {
        if (isUniqueError(error)) {
          return visitorId;
        }
        throw error;
      }
    }
    const id = randomUUID();
    await this.db().visitor.create({
      data: { id, lastSeen: new Date() },
    });
    return id;
  }

  private normalizeNames(titleZh: string, titleEn: string): { title: string; titleZh: string; titleEn: string } {
    const zh = titleZh.trim();
    const en = titleEn.trim();
    if (!zh || zh.length > 80) {
      throw new GameStoreError('Chinese name is required (max 80)', 400);
    }
    if (!en || en.length > 80) {
      throw new GameStoreError('English name is required (max 80)', 400);
    }
    if (!slugifyEnglishName(en)) {
      throw new GameStoreError('English name must contain a letter or number', 400);
    }
    return { title: zh, titleZh: zh, titleEn: en };
  }

  private async allocateSlug(titleEn: string, exceptId: string | null): Promise<string> {
    const slug = slugifyEnglishName(titleEn);
    if (!slug) {
      throw new GameStoreError('English name must contain a letter or number', 400);
    }
    const existing = await this.db().game.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existing && existing.id !== exceptId) {
      throw new GameStoreError('English name is already used', 400);
    }
    return slug;
  }

  /** 只补还没有中英文名的旧记录。已填写的名称保持不动。 */
  private async backfillNames(): Promise<void> {
    const rows = await this.db().game.findMany({
      select: { id: true, title: true, titleZh: true, titleEn: true, slug: true, sourceName: true },
    });
    const taken = new Set(rows.flatMap((row) => (row.slug ? [row.slug] : [])));
    for (const row of rows) {
      if (row.titleZh || row.titleEn) {
        continue;
      }
      const names = resolveStoredNames({ title: row.title, sourceName: row.sourceName });
      let slug = names.slug;
      if (slug && taken.has(slug)) {
        slug = null;
      } else if (slug) {
        taken.add(slug);
      }
      await this.db().game.update({
        where: { id: row.id },
        data: {
          title: names.title,
          titleZh: names.titleZh,
          titleEn: names.titleEn,
          slug,
        },
      });
    }
  }

  private assertId(id: string): void {
    if (!ID_RE.test(id)) {
      throw new GameStoreError('invalid id', 400);
    }
  }
}

export type { SeedResult };
