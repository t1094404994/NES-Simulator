import { readFile } from 'node:fs/promises';
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';

const size = { width: 1200, height: 630 };

export async function GET() {
  const font = await readFile(new URL('../../assets/og-sc.ttf', import.meta.url));
  const image = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#1a120e',
          display: 'flex',
          alignItems: 'center',
          padding: '0 88px',
        }}
      >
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
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 64 }}>
          <div style={{ fontSize: 78, color: '#f3eadf', letterSpacing: -1 }}>NES Simulator</div>
          <div
            style={{
              fontSize: 40,
              color: '#d6c7b8',
              marginTop: 18,
              fontFamily: 'Noto Sans SC',
            }}
          >
            在线红白机模拟器
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: 'Noto Sans SC', data: font, weight: 400, style: 'normal' }],
    },
  );
  image.headers.set('Cache-Control', 'public, max-age=86400');
  return image;
}
