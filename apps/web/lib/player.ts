import { API, apiUrl } from '@nes/shared';
import { API_BASE } from './api';

const FAVORITES_KEY = 'nes_favorites';

function endpoint(path: string): string {
  return apiUrl(API_BASE, path);
}

export function readFavorites(storage: Pick<Storage, 'getItem'>): string[] {
  try {
    const parsed = JSON.parse(storage.getItem(FAVORITES_KEY) || '[]') as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function writeFavorites(storage: Pick<Storage, 'setItem'>, ids: string[]): void {
  storage.setItem(FAVORITES_KEY, JSON.stringify(ids));
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  return fetch(endpoint(path), { ...init, credentials: 'include', cache: 'no-store' });
}

export async function currentPlayer(): Promise<{ email: string } | null> {
  const response = await send(API.authMe);
  if (!response.ok) return null;
  return response.json() as Promise<{ email: string }>;
}

export async function registerPlayer(email: string, password: string): Promise<void> {
  const response = await send(API.authRegister, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error('register failed');
}

export async function loginPlayer(email: string, password: string): Promise<void> {
  const response = await send(API.authLogin, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error('login failed');
}

export async function logoutPlayer(): Promise<void> {
  await send(API.authLogout, { method: 'POST' });
}

export async function pullFavorites(): Promise<string[] | null> {
  const response = await send(API.favorites);
  if (!response.ok) return null;
  const body = await response.json() as unknown;
  return Array.isArray(body) ? body.filter((id): id is string => typeof id === 'string') : [];
}

export async function pushFavorites(ids: string[]): Promise<void> {
  await send(API.favorites, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ids),
  });
}

export async function pushCloudState(romKey: string, slot: number, bytes: Uint8Array): Promise<void> {
  let binary = '';
  bytes.forEach((value) => {
    binary += String.fromCharCode(value);
  });
  await send(API.cloudState, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ romKey, slot, bytes: btoa(binary) }),
  });
}

export async function pullCloudState(romKey: string, slot: number): Promise<Uint8Array | null> {
  const response = await send(`${API.cloudState}?romKey=${encodeURIComponent(romKey)}&slot=${slot}`);
  if (!response.ok) return null;
  const body = await response.json() as { bytes?: string };
  if (!body.bytes) return null;
  const binary = atob(body.bytes);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
