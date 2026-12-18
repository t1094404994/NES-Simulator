export const STABLE_SHARE_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';
export const TRANSIENT_SHARE_CACHE = 'public, max-age=0';

export type CoverDisposition = 'ready' | 'absent' | 'unavailable';

export function isRasterImage(type: string | null, bytes: ArrayBuffer): boolean {
  if (type?.includes('webp') || type?.includes('svg')) return false;
  if (bytes.byteLength < 3) return false;
  const view = new Uint8Array(bytes);
  const png = view[0] === 0x89 && view[1] === 0x50 && view[2] === 0x4e && view[3] === 0x47;
  const jpeg = view[0] === 0xff && view[1] === 0xd8;
  const gif = view[0] === 0x47 && view[1] === 0x49 && view[2] === 0x46;
  return png || jpeg || gif;
}

export function coverDisposition(status: number, type: string | null, bytes: ArrayBuffer): CoverDisposition {
  if (status < 200 || status >= 300) return 'unavailable';
  return isRasterImage(type, bytes) ? 'ready' : 'absent';
}

export function shareImageCacheControl(disposition: CoverDisposition): string {
  return disposition === 'unavailable' ? TRANSIENT_SHARE_CACHE : STABLE_SHARE_CACHE;
}
