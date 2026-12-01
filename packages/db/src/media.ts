import { access, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const COVER_EXTS = ['jpg', 'png', 'webp', 'gif'] as const;

export function coverFilePath(dataDir: string, id: string, ext: string): string {
  return path.join(dataDir, 'covers', `${id}.${ext}`);
}

export function romFilePath(dataDir: string, id: string): string {
  return path.join(dataDir, 'roms', `${id}.nes`);
}

export async function ensureMediaDirs(dataDir: string): Promise<void> {
  await mkdir(path.join(dataDir, 'covers'), { recursive: true });
  await mkdir(path.join(dataDir, 'roms'), { recursive: true });
}

export async function fileExists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function writeAtomic(file: string, data: Buffer): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, data);
  await rename(temporary, file);
}

export async function writeCoverFile(dataDir: string, id: string, ext: string, data: Buffer): Promise<void> {
  await writeAtomic(coverFilePath(dataDir, id, ext), data);
}

export async function writeRomFile(dataDir: string, id: string, data: Buffer): Promise<void> {
  await writeAtomic(romFilePath(dataDir, id), data);
}

export async function readCoverFile(dataDir: string, id: string, ext: string): Promise<Buffer | null> {
  try {
    return await readFile(coverFilePath(dataDir, id, ext));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

export async function readRomFile(dataDir: string, id: string): Promise<Buffer | null> {
  try {
    return await readFile(romFilePath(dataDir, id));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

export async function removeCoverFile(dataDir: string, id: string, ext: string): Promise<void> {
  await unlink(coverFilePath(dataDir, id, ext)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  });
}

export async function removeGameMedia(dataDir: string, id: string): Promise<void> {
  await unlink(romFilePath(dataDir, id)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  });
  await Promise.all(COVER_EXTS.map((ext) => removeCoverFile(dataDir, id, ext)));
}
