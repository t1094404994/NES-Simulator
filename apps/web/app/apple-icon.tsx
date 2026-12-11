import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 50,
          background: 'linear-gradient(145deg, #2d2f35 0%, #101115 100%)',
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,.14)',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 148,
            height: 80,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 22px',
            border: '2px solid rgba(255,255,255,.1)',
            borderRadius: 40,
            background: 'linear-gradient(150deg, #555861 0%, #34373f 50%, #202228 100%)',
            boxShadow: '0 10px 18px rgba(0,0,0,.46), inset 0 1px 0 rgba(255,255,255,.12)',
          }}
        >
          <div style={{ position: 'relative', width: 42, height: 42, display: 'flex' }}>
            <div
              style={{
                position: 'absolute',
                left: 14,
                top: 0,
                width: 14,
                height: 42,
                borderRadius: 4,
                background: '#f5f0e8',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 14,
                width: 42,
                height: 14,
                borderRadius: 4,
                background: '#f5f0e8',
              }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <div
              style={{
                width: 29,
                height: 29,
                marginTop: 16,
                border: '5px solid #17181c',
                borderRadius: 999,
                background: 'linear-gradient(145deg, #ff9467, #e84b25)',
                boxShadow: '0 3px 0 #9c2b18',
              }}
            />
            <div
              style={{
                width: 21,
                height: 21,
                marginBottom: 18,
                border: '4px solid #17181c',
                borderRadius: 999,
                background: '#f5f0e8',
              }}
            />
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
