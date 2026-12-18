import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { coverSrc as joinCover, gameTitle, type GameItem } from '@nes/shared';
import { ImageResponse } from 'next/og';
import type { ReactElement } from 'react';
import { serverApiBase } from '@/lib/api';
import { fetchGame } from '@/lib/games';
import { messagesFor, type Locale } from '@/lib/i18n';
import { coverDisposition, shareImageCacheControl, type CoverDisposition } from '@/lib/ogCard';

export const runtime = 'nodejs';

const size = { width: 1200, height: 630 };
const fontName = 'Noto Sans SC';

async function loadCover(game: GameItem): Promise<{ disposition: CoverDisposition; bytes: ArrayBuffer | null }> {
  if (!game.coverUrl) return { disposition: 'absent', bytes: null };
  try {
    const response = await fetch(joinCover(serverApiBase(), game.coverUrl));
    const bytes = response.ok ? await response.arrayBuffer() : new ArrayBuffer(0);
    const disposition = coverDisposition(response.status, response.headers.get('content-type'), bytes);
    return { disposition, bytes: disposition === 'ready' ? bytes : null };
  } catch {
    return { disposition: 'unavailable', bytes: null };
  }
}

function titleSize(text: string): number {
  if (text.length > 28) return 40;
  if (text.length > 18) return 46;
  if (text.length > 14) return 52;
  return 68;
}

function Controller() {
  return (
    <div
      style={{
        width: 360,
        height: 184,
        background: '#2c241e',
        borderRadius: 92,
        border: '16px solid #4a3f36',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 48px',
        flex: 'none',
      }}
    >
      <div style={{ display: 'flex', width: 78, height: 78, position: 'relative' }}>
        <div
          style={{
            position: 'absolute',
            left: 26,
            top: 0,
            width: 26,
            height: 78,
            background: '#f3eadf',
            borderRadius: 4,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 26,
            width: 78,
            height: 26,
            background: '#f3eadf',
            borderRadius: 4,
          }}
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            background: '#c2410c',
            marginTop: 36,
            marginRight: 18,
          }}
        />
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            background: '#f3eadf',
            marginBottom: 36,
          }}
        />
      </div>
    </div>
  );
}

function CardText({ heading, subtitle }: { heading: string; subtitle: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 48, width: 640 }}>
      <div
        style={{
          display: 'flex',
          fontSize: titleSize(heading),
          lineHeight: 1.15,
          color: '#f3eadf',
          fontFamily: fontName,
        }}
      >
        {heading}
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: 32,
          lineHeight: 1.35,
          color: '#d6c7b8',
          marginTop: 22,
          fontFamily: fontName,
        }}
      >
        {subtitle}
      </div>
    </div>
  );
}

function ShareCard({
  heading,
  subtitle,
  cover,
}: {
  heading: string;
  subtitle: string;
  cover: ArrayBuffer | null;
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#1a120e',
        display: 'flex',
        alignItems: 'center',
        padding: '0 72px',
      }}
    >
      {cover ? (
        <div
          style={{
            width: 400,
            height: 520,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#2c241e',
            borderRadius: 28,
            overflow: 'hidden',
            flex: 'none',
          }}
        >
          <img src={cover as unknown as string} width={400} height={520} style={{ objectFit: 'contain' }} />
        </div>
      ) : (
        <Controller />
      )}
      <CardText heading={heading} subtitle={subtitle} />
    </div>
  );
}

function isMissingFile(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

async function readFont(): Promise<Buffer> {
  const candidates = [
    path.join(process.cwd(), 'assets/og-sc.ttf'),
    path.join(process.cwd(), 'apps/web/assets/og-sc.ttf'),
  ];
  let missing: unknown;
  for (const candidate of candidates) {
    try {
      return await readFile(candidate);
    } catch (error) {
      if (!isMissingFile(error)) {
        throw error;
      }
      missing = error;
    }
  }
  throw missing;
}

function imageResponse(element: ReactElement, font: Buffer, disposition: CoverDisposition) {
  const image = new ImageResponse(element, {
    ...size,
    fonts: [{ name: fontName, data: font, weight: 400, style: 'normal' }],
  });
  image.headers.set('Content-Type', 'image/png');
  image.headers.set('Cache-Control', shareImageCacheControl(disposition));
  return image;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale: Locale = url.searchParams.get('lang') === 'en' ? 'en' : 'zh';
  const messages = messagesFor(locale);
  const page = url.searchParams.get('page');
  const gameKey = url.searchParams.get('game')?.trim() ?? '';
  const font = await readFont();
  const site = {
    heading: page === 'local' ? messages.localRom : messages.homeHeading,
    subtitle: page === 'local' ? messages.fileStaysLocal : messages.shareTagline,
    cover: null as ArrayBuffer | null,
  };

  if (gameKey) {
    const game = await fetchGame(gameKey);
    if (game) {
      const cover = await loadCover(game);
      if (cover.disposition === 'ready' && cover.bytes) {
        return imageResponse(
          <ShareCard heading={gameTitle(game, locale)} subtitle={messages.shareTagline} cover={cover.bytes} />,
          font,
          'ready',
        );
      }
      if (cover.disposition === 'unavailable') {
        return imageResponse(<ShareCard heading={site.heading} subtitle={site.subtitle} cover={null} />, font, 'unavailable');
      }
    }
  }

  return imageResponse(<ShareCard heading={site.heading} subtitle={site.subtitle} cover={null} />, font, 'absent');
}
