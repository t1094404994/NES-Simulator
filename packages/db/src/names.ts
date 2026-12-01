import { slugifyEnglishName } from '@nes/shared';

/** 种子文件名（不含 .nes）到中英文名。英文站和 URL 用 en。 */
const KNOWN_NAMES: Record<string, { zh: string; en: string }> = {
  'dq-cn': { zh: '勇者斗恶龙', en: 'Dragon Quest' },
  'ff3-cn': { zh: '最终幻想 III', en: 'Final Fantasy III' },
  'hudsons-adventure-island-cn': { zh: '冒险岛', en: 'Adventure Island' },
  'nekketsu-fighting-legend-cn': { zh: '热血格斗传说', en: 'Nekketsu Fighting Legend' },
  'metal-gear': { zh: '', en: 'Metal Gear' },
  'snow-bros': { zh: '', en: 'Snow Bros' },
  'ninja-gaiden': { zh: '', en: 'Ninja Gaiden' },
  'super-mario-bros-3': { zh: '', en: 'Super Mario Bros 3' },
  'castlevania-ii-simons-quest': { zh: '', en: "Castlevania II: Simon's Quest" },
  'double-dragon-ii-the-revenge': { zh: '', en: 'Double Dragon II: The Revenge' },
};

export interface ResolvedNames {
  title: string;
  titleZh: string;
  titleEn: string;
  slug: string | null;
}

function hasCjk(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text);
}

function sourceKey(sourceName: string | null): string {
  return sourceName?.replace(/\.nes$/i, '') ?? '';
}

/** 给还没有中英文名的旧记录和种子游戏补名称。slug 冲突时留空，交给后台改。 */
export function resolveStoredNames(input: { title: string; sourceName: string | null }): ResolvedNames {
  const known = KNOWN_NAMES[sourceKey(input.sourceName)];
  if (known) {
    const slug = slugifyEnglishName(known.en);
    return {
      title: known.zh || known.en,
      titleZh: known.zh,
      titleEn: known.en,
      slug: slug || null,
    };
  }
  if (!hasCjk(input.title)) {
    const slug = slugifyEnglishName(input.title);
    return {
      title: input.title,
      titleZh: '',
      titleEn: input.title,
      slug: slug || null,
    };
  }
  return {
    title: input.title,
    titleZh: input.title,
    titleEn: '',
    slug: null,
  };
}
