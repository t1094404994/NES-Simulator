import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import Database from 'better-sqlite3';

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);
const INIT_MIGRATION = '20261012061333_init';
const NAMES_MIGRATION = '20261201160000_game_names';

export async function migrateDatabase(databaseUrl: string, dataDir: string): Promise<void> {
  try {
    await deploy(databaseUrl, dataDir);
  } catch (error) {
    const output = commandOutput(error);
    if (output.includes(NAMES_MIGRATION) && (output.includes('P3009') || output.includes('P3018'))) {
      const file = sqliteFile(databaseUrl);
      if (!file || !repairGameNames(file)) {
        throw error;
      }
      if (prepareGameNamesHistory(file)) {
        await resolveApplied(databaseUrl, dataDir, NAMES_MIGRATION);
      }
      await deploy(databaseUrl, dataDir);
      return;
    }
    if (!output.includes('P3005')) {
      throw error;
    }
    const file = sqliteFile(databaseUrl);
    const catalog = file ? inspectCatalog(file) : 'unknown';
    if (catalog === 'legacy' && file) {
      removeDatabase(file);
      await deploy(databaseUrl, dataDir);
      return;
    }
    if (catalog === 'current-without-history') {
      await resolveApplied(databaseUrl, dataDir, INIT_MIGRATION);
      await deploy(databaseUrl, dataDir);
      return;
    }
    throw error;
  }
}

async function deploy(databaseUrl: string, dataDir: string): Promise<void> {
  await prisma(databaseUrl, dataDir, ['migrate', 'deploy']);
}

async function resolveApplied(databaseUrl: string, dataDir: string, migration: string): Promise<void> {
  await prisma(databaseUrl, dataDir, ['migrate', 'resolve', '--applied', migration]);
}

function repairGameNames(file: string): boolean {
  const db = new Database(file);
  try {
    const columns = tableColumns(db, 'Game');
    if (!columns.has('title')) {
      return false;
    }
    if (!columns.has('titleZh')) {
      db.exec(`ALTER TABLE "Game" ADD COLUMN "titleZh" TEXT NOT NULL DEFAULT ''`);
    }
    if (!columns.has('titleEn')) {
      db.exec(`ALTER TABLE "Game" ADD COLUMN "titleEn" TEXT NOT NULL DEFAULT ''`);
    }
    if (!columns.has('slug')) {
      db.exec(`ALTER TABLE "Game" ADD COLUMN "slug" TEXT`);
    }
    if (!columns.has('updatedAt')) {
      db.exec(`ALTER TABLE "Game" ADD COLUMN "updatedAt" DATETIME NOT NULL DEFAULT '1970-01-01 00:00:00'`);
      db.exec(`UPDATE "Game" SET "updatedAt" = "createdAt"`);
    }
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "Game_slug_key" ON "Game"("slug")`);
    return true;
  } finally {
    db.close();
  }
}

/** 删掉未完成的记录。已经成功的记录改成当前文件的校验和。返回值表示还需要标记为已应用。 */
function prepareGameNamesHistory(file: string): boolean {
  const checksum = createHash('sha256').update(readFileSync(gameNamesSqlPath())).digest('hex');
  const db = new Database(file);
  try {
    db.prepare(`DELETE FROM _prisma_migrations WHERE migration_name = ? AND finished_at IS NULL`).run(NAMES_MIGRATION);
    const applied = db.prepare(
      `SELECT COUNT(*) AS count FROM _prisma_migrations WHERE migration_name = ? AND finished_at IS NOT NULL AND rolled_back_at IS NULL`,
    ).get(NAMES_MIGRATION) as { count: number };
    if (applied.count > 0) {
      db.prepare(
        `UPDATE _prisma_migrations SET checksum = ? WHERE migration_name = ? AND finished_at IS NOT NULL AND rolled_back_at IS NULL`,
      ).run(checksum, NAMES_MIGRATION);
      return false;
    }
    return true;
  } finally {
    db.close();
  }
}

function gameNamesSqlPath(): string {
  return path.join(findDbPackageRoot(), 'prisma', 'migrations', NAMES_MIGRATION, 'migration.sql');
}

function tableColumns(db: Database.Database, table: string): Set<string> {
  return new Set(
    (db.prepare(`PRAGMA table_info('${table}')`).all() as { name: string }[]).map((row) => row.name),
  );
}

async function prisma(databaseUrl: string, dataDir: string, args: string[]): Promise<void> {
  const prismaPkgPath = require.resolve('prisma/package.json');
  const prismaPkg = require(prismaPkgPath) as { bin?: { prisma?: string } };
  const bin = prismaPkg.bin?.prisma;
  if (!bin) {
    throw new Error('prisma cli is missing');
  }
  const entry = path.join(path.dirname(prismaPkgPath), bin);
  const packageRoot = findDbPackageRoot();
  await execFileAsync(process.execPath, [entry, ...args], {
    cwd: packageRoot,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      DATA_DIR: dataDir,
    },
  });
}

function sqliteFile(databaseUrl: string): string | null {
  if (!databaseUrl.startsWith('file:')) {
    return null;
  }
  const file = databaseUrl.slice('file:'.length);
  return file || null;
}

type Catalog = 'legacy' | 'current-without-history' | 'unknown';

function inspectCatalog(file: string): Catalog {
  if (!existsSync(file)) {
    return 'unknown';
  }
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    const names = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[])
        .map((row) => row.name),
    );
    if (names.has('_prisma_migrations')) {
      return 'unknown';
    }
    if (names.size === 1 && names.has('games')) {
      return 'legacy';
    }
    if (names.has('Game')) {
      return 'current-without-history';
    }
    return 'unknown';
  } finally {
    db.close();
  }
}

function removeDatabase(file: string): void {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const target = `${file}${suffix}`;
    if (existsSync(target)) {
      unlinkSync(target);
    }
  }
}

function findDbPackageRoot(): string {
  const starts = [path.dirname(fileURLToPath(import.meta.url)), process.cwd()];
  for (const start of starts) {
    let dir = start;
    for (let i = 0; i < 8; i += 1) {
      if (existsSync(path.join(dir, 'prisma', 'schema.prisma')) && existsSync(path.join(dir, 'package.json'))) {
        return dir;
      }
      const nested = path.join(dir, 'packages', 'db');
      if (existsSync(path.join(nested, 'prisma', 'schema.prisma'))) {
        return nested;
      }
      const parent = path.dirname(dir);
      if (parent === dir) {
        break;
      }
      dir = parent;
    }
  }
  throw new Error('cannot find @nes/db package root');
}

function commandOutput(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return '';
  }
  const failed = error as { stdout?: unknown; stderr?: unknown; message?: unknown };
  return [failed.stderr, failed.stdout, failed.message].map((part) => {
    if (typeof part === 'string') {
      return part;
    }
    if (Buffer.isBuffer(part)) {
      return part.toString('utf8');
    }
    return '';
  }).join('\n');
}
