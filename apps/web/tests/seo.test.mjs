import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coverDisposition, shareImageCacheControl, STABLE_SHARE_CACHE, TRANSIENT_SHARE_CACHE } from '../lib/ogCard.ts';
import { pageMeta, shareImagePath, SITE_URL } from '../lib/seo.ts';

test('shareImagePath selects the language, local page, or game card', () => {
  assert.equal(shareImagePath('zh'), `${SITE_URL}/og.png?lang=zh`);
  assert.equal(shareImagePath('en', { page: 'local' }), `${SITE_URL}/og.png?lang=en&page=local`);
  assert.equal(
    shareImagePath('zh', { page: 'local', game: 'adventure-island' }),
    `${SITE_URL}/og.png?lang=zh&game=adventure-island`,
  );
});

test('pageMeta shares the heading and an absolute 1200x630 png', () => {
  const image = shareImagePath('zh');
  const meta = pageMeta({
    title: 'Document title',
    heading: 'Visible heading',
    description: 'Description',
    path: '/',
    locale: 'zh',
    image,
    imageAlt: 'Visible heading',
  });
  assert.equal(meta.openGraph?.title, 'Visible heading');
  assert.equal(meta.twitter?.title, 'Visible heading');
  assert.equal(meta.openGraph?.url, SITE_URL);
  const ogImage = meta.openGraph?.images?.[0];
  assert.equal(ogImage?.url, image);
  assert.equal(ogImage?.alt, 'Visible heading');
  assert.equal(ogImage?.width, 1200);
  assert.equal(ogImage?.height, 630);
  assert.equal(ogImage?.type, 'image/png');
  const twitterImage = meta.twitter?.images?.[0];
  assert.equal(twitterImage?.url, image);
  assert.equal(twitterImage?.width, 1200);
  assert.equal(twitterImage?.height, 630);
});

test('a failed cover is not cached as a stable share image', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]).buffer;
  assert.equal(coverDisposition(200, 'image/png', png), 'ready');
  assert.equal(shareImageCacheControl('ready'), STABLE_SHARE_CACHE);
  assert.equal(coverDisposition(200, 'image/webp', png), 'absent');
  assert.equal(shareImageCacheControl('absent'), STABLE_SHARE_CACHE);
  assert.equal(coverDisposition(503, 'image/png', png), 'unavailable');
  assert.equal(shareImageCacheControl('unavailable'), TRANSIENT_SHARE_CACHE);
  assert.equal(TRANSIENT_SHARE_CACHE.includes('86400'), false);
});

test('pageMeta uses the document title when no heading is given', () => {
  const meta = pageMeta({
    title: 'Adventure Island',
    description: 'About',
    path: '/play/adventure-island',
    locale: 'en',
  });
  assert.equal(meta.openGraph?.title, 'Adventure Island');
  assert.equal(meta.openGraph?.images?.[0]?.url, `${SITE_URL}/og.png?lang=en`);
  assert.equal(meta.openGraph?.url, `${SITE_URL}/en/play/adventure-island`);
});
