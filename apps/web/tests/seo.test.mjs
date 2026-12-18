import { strict as assert } from 'node:assert';
import { test } from 'node:test';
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
