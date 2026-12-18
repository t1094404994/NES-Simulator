import { Heading, Text } from '@radix-ui/themes';
import { messagesFor, type Locale } from '@/lib/i18n';

const copy = {
  privacy: {
    zh: [
      '这个站点可以不登录直接游玩。浏览器会保存最近游玩、收藏、键位和即时存档，这些数据留在你的设备上。',
      '访问和游玩次数会记到服务器，用来统计热门游戏。登录后，收藏和即时存档可以同步到你的账号。',
      '我们不出售这些记录。你可以清除浏览器数据，或退出账号后停止同步。',
    ],
    en: [
      'You can play without an account. Recent games, favorites, keys, and save states stay on this device.',
      'Visit and play counts are stored so the library can rank popular games. After you sign in, favorites and save states can sync.',
      'These records are not sold. Clear the browser data, or sign out, to stop local or account sync.',
    ],
  },
  terms: {
    zh: [
      '游戏在浏览器里运行。请使用你有权游玩的 ROM。',
      '服务按现状提供，可能因维护、下架或兼容问题中断。',
      '账号只用于同步收藏和存档。请保管好密码。',
    ],
    en: [
      'Games run in the browser. Use ROMs you have the right to play.',
      'The service is provided as available and may stop for maintenance, removal, or compatibility.',
      'Accounts only sync favorites and save states. Keep the password private.',
    ],
  },
  copyright: {
    zh: [
      '游戏名称、封面和 ROM 的权利属于各自的权利人。',
      '如果你是权利人并希望下架某个条目，请联系站点管理员，写明作品、页面地址和权利证明。',
      '核实后会把该游戏设为不公开，公开列表和 ROM 下载都会停止。',
    ],
    en: [
      'Names, covers, and ROMs belong to their rightsholders.',
      'If you are a rightsholder and want an entry removed, contact the site operator with the work, the page address, and proof of rights.',
      'After review the game is unpublished, so it leaves the public list and ROM download.',
    ],
  },
} as const;

export function LegalPage({ locale, kind }: { locale: Locale; kind: keyof typeof copy }) {
  const messages = messagesFor(locale);
  const title = kind === 'privacy' ? messages.privacy : kind === 'terms' ? messages.terms : messages.copyrightNotice;
  return (
    <main className="page-shell legal-page">
      <Heading size="8" as="h1">{title}</Heading>
      {copy[kind][locale].map((paragraph) => (
        <Text key={paragraph} as="p" size="3">{paragraph}</Text>
      ))}
    </main>
  );
}
