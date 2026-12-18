export const locales = ['zh', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'zh';

export type Messages = {
  siteDescription: string;
  homeTitle: string;
  homeLead: string;
  homeEyebrow: string;
  heroTitle: string;
  browseGames: string;
  gameCount: (count: number) => string;
  instantPlay: string;
  browserReady: string;
  continuePlaying: string;
  lastPlayed: string;
  searchGames: string;
  searchPlaceholder: string;
  sortBy: string;
  sortRecent: string;
  sortTitle: string;
  libraryView: string;
  viewComfortable: string;
  viewCompact: string;
  noSearchResults: string;
  clearSearch: string;
  preferenceFailed: string;
  keywords: string[];
  gameList: string;
  gameListName: string;
  pickLocalRom: string;
  gameListFailed: (apiBase: string) => string;
  noGames: string;
  playAbout: (title: string) => string;
  playControls: string;
  gamepadHelp: string;
  backToLibrary: string;
  playOtherLanguage: string;
  playGeneric: string;
  gameNotFoundTitle: string;
  gameNotFoundDescription: string;
  gameFallbackTitle: string;
  localRom: string;
  localRomDescription: string;
  back: string;
  fileStaysLocal: string;
  pickNesFile: string;
  dropNesFile: string;
  dropNesHint: string;
  localPrivacy: string;
  readFileFailed: string;
  pageNotFoundTitle: string;
  pageNotFoundDescription: string;
  backHome: string;
  loadFailedTitle: string;
  loadFailedDescription: string;
  cannotStart: string;
  loadFailed: string;
  serverUnreachable: string;
  gameMissing: string;
  romDownloadFailed: string;
  unrecognizedRom: string;
  backAria: string;
  settingsAria: string;
  keyboardHelp: string;
  start: string;
  resume: string;
  pause: string;
  debugOn: string;
  debugOff: string;
  clearSave: string;
  core: string;
  coreActive: (core: string) => string;
  coreRestart: string;
  saveState: string;
  loadState: string;
  stateSaved: string;
  stateMissing: string;
  stateFailed: string;
  swapFailed: string;
  fullscreen: string;
  rewind: string;
  rewindEmpty: string;
  screenshot: string;
  screenshotSaved: string;
  cheats: string;
  cheatsHint: string;
  cheatsApplied: (count: number) => string;
  cheatsRejected: (count: number) => string;
  cheatsUnsupported: string;
  touch2p: string;
  resetKeys: string;
  pressKey: string;
  sortPopular: string;
  categoryAll: string;
  featured: string;
  favorite: string;
  related: string;
  privacy: string;
  terms: string;
  copyrightNotice: string;
  account: string;
  accountLead: string;
  email: string;
  password: string;
  register: string;
  login: string;
  logout: string;
  signedIn: string;
  loadMore: string;
  coreSettingFailed: string;
  execution: string;
  executionMain: string;
  executionWorker: string;
  executionSettingFailed: string;
  speed: string;
  audioOn: string;
  audioOff: string;
  pixels: string;
  controlsSection: string;
  displaySection: string;
  advancedSection: string;
  fit: string;
  renderer: string;
  aspect: string;
  native: string;
  fps: (present: number, sim: number) => string;
  closeAria: string;
  padUp: string;
  padDown: string;
  padLeft: string;
  padRight: string;
  loading: string;
  pressToStart: string;
  homeHeading: string;
  shareTagline: string;
  faqTitle: string;
  faq: readonly { question: string; answer: string }[];
  playAboutTitle: string;
  breadcrumbLabel: string;
  breadcrumbHome: string;
  primaryNav: string;
  share: string;
  shareCopy: string;
  shareCopied: string;
  shareSystem: string;
  shareWechatHint: string;
  chinese: string;
  english: string;
};

const zh: Messages = {
  siteDescription: '免费在线 NES / FC 红白机模拟器。在浏览器中打开游戏库就能玩，也可以选择本机 ROM，文件不会上传。支持键盘、手柄和手机，无需安装。',
  homeTitle: 'NES Simulator：在线红白机模拟器',
  homeLead: '在浏览器里直接游玩 FC / NES 游戏，支持键盘和手柄。也可以打开本地 ROM，文件不会上传。手机和电脑都能玩。',
  homeEyebrow: '重温 8-bit 时代',
  heroTitle: '把童年经典，\n装进浏览器。',
  browseGames: '浏览游戏',
  gameCount: (count) => `${count} 款游戏`,
  instantPlay: '打开即玩',
  browserReady: '无需安装 · 支持键盘与手柄',
  continuePlaying: '继续游玩',
  lastPlayed: '最近启动',
  searchGames: '搜索游戏',
  searchPlaceholder: '搜索游戏名称…',
  sortBy: '排序',
  sortRecent: '最近在玩',
  sortPopular: '热门',
  sortTitle: '名称',
  categoryAll: '全部',
  featured: '推荐',
  favorite: '收藏',
  related: '同类游戏',
  privacy: '隐私政策',
  terms: '用户协议',
  copyrightNotice: '版权与下架',
  account: '账号',
  accountLead: '账号用来同步收藏和即时存档。不登录也可以直接玩。',
  email: '邮箱',
  password: '密码',
  register: '注册',
  login: '登录',
  logout: '退出',
  signedIn: '已登录',
  loadMore: '加载更多',
  libraryView: '游戏列表视图',
  viewComfortable: '舒适',
  viewCompact: '紧凑',
  noSearchResults: '没有找到匹配的游戏',
  clearSearch: '清除搜索',
  preferenceFailed: '无法读取或保存界面偏好，当前设置仅对本次访问生效。',
  keywords: ['NES', 'FC', '红白机', '模拟器', '在线游戏'],
  gameList: '游戏列表',
  gameListName: 'NES Simulator 游戏列表',
  pickLocalRom: '选择本地 ROM',
  gameListFailed: (apiBase) => `游戏列表加载失败。请先启动后台（默认 ${apiBase}）。`,
  noGames: '还没有游戏。可以直接选择本地 ROM。',
  playAbout: (title) => `在浏览器里直接玩《${title}》。打开这个页面就能开始，不用安装，也不用注册。电脑可以用键盘或手柄，手机可以用屏幕按键，横屏和竖屏都能玩。`,
  playControls: '操作说明',
  gamepadHelp: '手柄接上后按标准红白机键位。手机上用屏幕方向键和 A / B。',
  backToLibrary: '返回游戏库',
  playOtherLanguage: 'English',
  playGeneric: '在浏览器中游玩这款 NES 游戏，打开即玩，无需安装。',
  gameNotFoundTitle: '找不到游戏',
  gameNotFoundDescription: '这个地址没有对应的 NES 游戏。',
  gameFallbackTitle: '游戏',
  localRom: '本地 ROM',
  localRomDescription: '选择本机 .nes 文件，在浏览器里直接游玩。文件不会上传。',
  back: '返回',
  fileStaysLocal: '文件只在浏览器里运行，不会上传。',
  pickNesFile: '选择 .nes 文件',
  dropNesFile: '拖入你的 .nes 文件',
  dropNesHint: '或点击这里从设备中选择',
  localPrivacy: '100% 本地运行，不上传 ROM',
  readFileFailed: '读取文件失败',
  pageNotFoundTitle: '页面不存在',
  pageNotFoundDescription: '这个地址没有对应的页面。',
  backHome: '返回首页',
  loadFailedTitle: '加载失败',
  loadFailedDescription: '这款 NES 游戏暂时无法在浏览器中运行。',
  cannotStart: '无法开始游戏',
  loadFailed: '加载失败',
  serverUnreachable: '无法连接服务器',
  gameMissing: '找不到这款游戏',
  romDownloadFailed: 'ROM 下载失败',
  unrecognizedRom: '无法识别的 ROM',
  backAria: '返回',
  settingsAria: '设置',
  keyboardHelp: '键盘：J / L 为 A / B，W A S D 方向，Q / E 为 Select / Start',
  start: '开始',
  resume: '继续',
  pause: '暂停',
  debugOn: '调试：开',
  debugOff: '调试：关',
  clearSave: '清除存档',
  core: '模拟核心',
  coreActive: (core) => `当前运行：${core}`,
  coreRestart: '切换会保留当前进度并立即生效。',
  saveState: '存档',
  loadState: '读档',
  stateSaved: '已写入即时存档',
  stateMissing: '这个槽位还是空的',
  stateFailed: '即时存档失败',
  swapFailed: '切换没有生效，仍使用原来的核心',
  fullscreen: '全屏',
  rewind: '回退',
  rewindEmpty: '还没有可回退的进度',
  screenshot: '截图',
  screenshotSaved: '已保存截图',
  cheats: '金手指',
  cheatsHint: '每行一条 Game Genie 码，或 8000:3E / 8000:3E:7F。最多 8 条。',
  cheatsApplied: (count) => `已启用 ${count} 条`,
  cheatsRejected: (count) => `${count} 条无法识别`,
  cheatsUnsupported: '当前 WASM 核心还不支持金手指，请改用 JavaScript 核心',
  touch2p: '触屏双人',
  resetKeys: '恢复默认键位',
  pressKey: '按下要绑定的键',
  coreSettingFailed: '无法保存核心设置，请检查浏览器存储权限。',
  execution: '运行线程',
  executionMain: '主线程',
  executionWorker: 'Worker',
  executionSettingFailed: '无法保存运行线程设置，请检查浏览器存储权限。',
  speed: '倍速',
  audioOn: '声音：开',
  audioOff: '声音：关',
  pixels: '像素',
  controlsSection: '游戏控制',
  displaySection: '画面显示',
  advancedSection: '高级设置',
  fit: '适应',
  renderer: '渲染',
  aspect: '画面',
  native: '原始',
  fps: (present, sim) => `画面 ${present} · 模拟 ${sim}`,
  closeAria: '关闭',
  padUp: '上',
  padDown: '下',
  padLeft: '左',
  padRight: '右',
  loading: '加载中',
  pressToStart: '点击开始，唤醒 8-bit 记忆',
  homeHeading: '在线 NES / 红白机模拟器',
  shareTagline: '打开即玩，无需安装',
  faqTitle: '常见问题',
  faq: [
    {
      question: '怎么开始玩？',
      answer: '从游戏列表打开一款游戏，页面加载后就能玩。不用安装，也不用注册。',
    },
    {
      question: '键盘和手柄怎么操作？',
      answer: '键盘上 J / L 是 A / B，W A S D 是方向，Q / E 是 Select / Start。手柄接上后使用标准红白机键位。',
    },
    {
      question: '本地 ROM 会上传吗？',
      answer: '不会。选择本机的 .nes 文件后，游戏只在这个浏览器里运行，文件不会离开你的设备。',
    },
    {
      question: '手机上能玩吗？',
      answer: '可以。用屏幕上的方向键和 A / B，横屏和竖屏都可以。',
    },
  ],
  playAboutTitle: '关于这款游戏',
  breadcrumbLabel: '当前位置',
  breadcrumbHome: '首页',
  primaryNav: '主导航',
  share: '分享',
  shareCopy: '复制链接',
  shareCopied: '已复制链接',
  shareSystem: '系统分享',
  shareWechatHint: '用微信扫码打开这个页面',
  chinese: '中文',
  english: 'EN',
};

const en: Messages = {
  siteDescription: 'Free online NES / Famicom emulator. Open the library and play in your browser, or choose a local ROM that stays on your device. Keyboard, gamepad, and phone. No install.',
  homeTitle: 'NES Simulator: Online NES Emulator',
  homeLead: 'Play NES games in your browser with a keyboard or gamepad. You can also open a local ROM; the file stays on your device. It works on phones and computers.',
  homeEyebrow: 'The 8-bit era, replayed',
  heroTitle: 'Classic games.\nRight in your browser.',
  browseGames: 'Browse games',
  gameCount: (count) => `${count} games`,
  instantPlay: 'Play instantly',
  browserReady: 'No install · Keyboard and gamepad ready',
  continuePlaying: 'Continue playing',
  lastPlayed: 'Recently played',
  searchGames: 'Search games',
  searchPlaceholder: 'Search game names…',
  sortBy: 'Sort',
  sortRecent: 'Recently played',
  sortPopular: 'Popular',
  sortTitle: 'Title',
  categoryAll: 'All',
  featured: 'Featured',
  favorite: 'Favorite',
  related: 'Similar games',
  privacy: 'Privacy',
  terms: 'Terms',
  copyrightNotice: 'Copyright',
  account: 'Account',
  accountLead: 'An account syncs favorites and save states. You can still play without one.',
  email: 'Email',
  password: 'Password',
  register: 'Register',
  login: 'Log in',
  logout: 'Log out',
  signedIn: 'Signed in',
  loadMore: 'Load more',
  libraryView: 'Library view',
  viewComfortable: 'Comfortable',
  viewCompact: 'Compact',
  noSearchResults: 'No matching games found',
  clearSearch: 'Clear search',
  preferenceFailed: 'Could not read or save interface preferences. Changes apply for this visit only.',
  keywords: ['NES', 'Famicom', 'emulator', 'online', 'ROM'],
  gameList: 'Games',
  gameListName: 'NES Simulator games',
  pickLocalRom: 'Open local ROM',
  gameListFailed: (apiBase) => `Couldn't load the game list. Start the server (default ${apiBase}).`,
  noGames: 'No games yet. You can open a local ROM.',
  playAbout: (title) => `Play ${title} in your browser. Open this page and start, with nothing to install and no account. Use a keyboard or gamepad on a computer, or the on-screen buttons on a phone. It works in portrait and landscape.`,
  playControls: 'Controls',
  gamepadHelp: 'A connected gamepad uses the standard NES layout. On a phone, use the on-screen D-pad and A / B.',
  backToLibrary: 'Back to the library',
  playOtherLanguage: '中文版',
  playGeneric: 'Play this NES game in the browser. No install.',
  gameNotFoundTitle: 'Game not found',
  gameNotFoundDescription: 'This address does not match an NES game.',
  gameFallbackTitle: 'Game',
  localRom: 'Local ROM',
  localRomDescription: 'Choose a .nes file on this device and play it in the browser. The file is not uploaded.',
  back: 'Back',
  fileStaysLocal: 'The file stays in your browser and is not uploaded.',
  pickNesFile: 'Choose a .nes file',
  dropNesFile: 'Drop your .nes file here',
  dropNesHint: 'or click to choose one from your device',
  localPrivacy: 'Runs 100% locally. Your ROM is not uploaded.',
  readFileFailed: 'Could not read the file',
  pageNotFoundTitle: 'Page not found',
  pageNotFoundDescription: 'This address does not match a page.',
  backHome: 'Back to home',
  loadFailedTitle: 'Could not load',
  loadFailedDescription: 'This NES game cannot run in the browser right now.',
  cannotStart: 'Cannot start the game',
  loadFailed: 'Could not load',
  serverUnreachable: 'Cannot reach the server',
  gameMissing: 'This game was not found',
  romDownloadFailed: 'Could not download the ROM',
  unrecognizedRom: 'Unrecognized ROM',
  backAria: 'Back',
  settingsAria: 'Settings',
  keyboardHelp: 'Keyboard: J / L are A / B, W A S D move, Q / E are Select / Start',
  start: 'Start',
  resume: 'Resume',
  pause: 'Pause',
  debugOn: 'Debug: on',
  debugOff: 'Debug: off',
  clearSave: 'Clear save',
  core: 'Core',
  coreActive: (core) => `Currently running: ${core}`,
  coreRestart: 'Switching keeps your place and applies immediately.',
  saveState: 'Save',
  loadState: 'Load',
  stateSaved: 'State saved',
  stateMissing: 'That slot is empty',
  stateFailed: 'Could not save the state',
  swapFailed: 'The switch did not apply. The previous core is still running.',
  fullscreen: 'Full screen',
  rewind: 'Rewind',
  rewindEmpty: 'Nothing to rewind yet',
  screenshot: 'Screenshot',
  screenshotSaved: 'Screenshot saved',
  cheats: 'Game Genie',
  cheatsHint: 'One Game Genie code per line, or 8000:3E / 8000:3E:7F. Up to 8.',
  cheatsApplied: (count) => `${count} active`,
  cheatsRejected: (count) => `${count} could not be read`,
  cheatsUnsupported: 'This WASM build has no cheat support. Switch to the JavaScript core.',
  touch2p: 'Touch player 2',
  resetKeys: 'Reset keys',
  pressKey: 'Press a key to bind',
  coreSettingFailed: 'Could not save the core setting. Check browser storage permissions.',
  execution: 'Execution',
  executionMain: 'Main thread',
  executionWorker: 'Worker',
  executionSettingFailed: 'Could not save the execution setting. Check browser storage permissions.',
  speed: 'Speed',
  audioOn: 'Audio: on',
  audioOff: 'Audio: off',
  pixels: 'Pixels',
  controlsSection: 'Game controls',
  displaySection: 'Display',
  advancedSection: 'Advanced',
  fit: 'Fit',
  renderer: 'Renderer',
  aspect: 'Picture',
  native: 'Native',
  fps: (present, sim) => `Video ${present} · Sim ${sim}`,
  closeAria: 'Close',
  padUp: 'Up',
  padDown: 'Down',
  padLeft: 'Left',
  padRight: 'Right',
  loading: 'Loading',
  pressToStart: 'Press start and bring the 8-bit classics back',
  homeHeading: 'Online NES emulator',
  shareTagline: 'Play in the browser. No install.',
  faqTitle: 'Common questions',
  faq: [
    {
      question: 'How do I start?',
      answer: 'Open a game from the library and play on that page. There is nothing to install and no account to create.',
    },
    {
      question: 'How do the keyboard and gamepad work?',
      answer: 'On a keyboard, J / L are A / B, W A S D move, and Q / E are Select / Start. A gamepad uses the standard NES layout.',
    },
    {
      question: 'Is a local ROM uploaded?',
      answer: 'No. A .nes file you choose runs only in this browser and stays on your device.',
    },
    {
      question: 'Can I play on a phone?',
      answer: 'Yes. Use the on-screen D-pad and A / B. Portrait and landscape both work.',
    },
  ],
  playAboutTitle: 'About this game',
  breadcrumbLabel: 'Breadcrumb',
  breadcrumbHome: 'Home',
  primaryNav: 'Primary',
  share: 'Share',
  shareCopy: 'Copy link',
  shareCopied: 'Link copied',
  shareSystem: 'Share with an app',
  shareWechatHint: 'Scan with WeChat to open this page',
  chinese: '中文',
  english: 'EN',
};

const catalogs: Record<Locale, Messages> = { zh, en };

const errorKey = {
  UNRECOGNIZED_ROM: 'unrecognizedRom',
  LOAD_FAILED: 'loadFailed',
  GAME_NOT_FOUND: 'gameMissing',
  ROM_DOWNLOAD_FAILED: 'romDownloadFailed',
  SERVER_UNREACHABLE: 'serverUnreachable',
  READ_FILE_FAILED: 'readFileFailed',
} as const;

export function isLocale(value: string): value is Locale {
  return value === 'zh' || value === 'en';
}

export function resolveLocale(value: string | undefined): Locale {
  return value === 'en' ? 'en' : defaultLocale;
}

export function messagesFor(locale: Locale): Messages {
  return catalogs[locale];
}

export function htmlLang(locale: Locale): string {
  return locale === 'zh' ? 'zh-CN' : 'en';
}

export function ogLocale(locale: Locale): string {
  return locale === 'zh' ? 'zh_CN' : 'en_US';
}

export function localePath(locale: Locale, path: string): string {
  const queryIndex = path.indexOf('?');
  const pathname = queryIndex === -1 ? path : path.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : path.slice(queryIndex);
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (locale === 'zh') {
    return `${normalized}${query}`;
  }
  if (normalized === '/') {
    return `/en${query}`;
  }
  return `/en${normalized}${query}`;
}

export function stripLocale(pathname: string): string {
  for (const locale of locales) {
    if (pathname === `/${locale}`) {
      return '/';
    }
    if (pathname.startsWith(`/${locale}/`)) {
      return pathname.slice(locale.length + 1);
    }
  }
  return pathname || '/';
}

export function translateError(code: string, messages: Messages): string {
  const key = errorKey[code as keyof typeof errorKey];
  if (!key) {
    return code;
  }
  return messages[key];
}
