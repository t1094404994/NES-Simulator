/** 一条作用在 CPU $8000–$FFFF 读上的金手指。compare 为空时无条件替换。 */
export type PrgCheat = {
  address: number;
  value: number;
  compare: number | null;
};

const ALPHABET = 'APZLGITYEOXUKSVN';
const MAX_CHEATS = 8;

function letter(char: string): number | null {
  const index = ALPHABET.indexOf(char);
  return index < 0 ? null : index;
}

/** 解码 6 位或 8 位 Game Genie 码。算法与 FCEUX 的 FCEUI_DecodeGG 一致。 */
export function decodeGameGenie(code: string): PrgCheat | null {
  const text = code.trim().toUpperCase();
  if (text.length !== 6 && text.length !== 8) return null;
  const nibbles: number[] = [];
  for (const char of text) {
    const value = letter(char);
    if (value == null) return null;
    nibbles.push(value);
  }
  let address = 0x8000;
  let value = 0;
  const take = (index: number) => nibbles[index] ?? 0;
  value |= take(0) & 0x07;
  value |= (take(0) & 0x08) << 4;
  value |= (take(1) & 0x07) << 4;
  address |= (take(1) & 0x08) << 4;
  address |= (take(2) & 0x07) << 4;
  address |= (take(3) & 0x07) << 12;
  address |= take(3) & 0x08;
  address |= take(4) & 0x07;
  address |= (take(4) & 0x08) << 8;
  address |= (take(5) & 0x07) << 8;
  if (text.length === 6) {
    value |= take(5) & 0x08;
    return { address, value, compare: null };
  }
  let compare = take(5) & 0x08;
  compare |= take(6) & 0x07;
  compare |= (take(6) & 0x08) << 4;
  compare |= (take(7) & 0x07) << 4;
  value |= take(7) & 0x08;
  return { address, value, compare };
}

function decodeHex(text: string): PrgCheat | null {
  const match = /^([0-9A-F]{4}):([0-9A-F]{2})(?::([0-9A-F]{2}))?$/.exec(text);
  if (!match) return null;
  const address = Number.parseInt(match[1], 16);
  if (address < 0x8000) return null;
  return {
    address,
    value: Number.parseInt(match[2], 16),
    compare: match[3] ? Number.parseInt(match[3], 16) : null,
  };
}

export function decodeCheat(text: string): PrgCheat | null {
  const compact = text.trim().toUpperCase().replace(/[^A-Z0-9:]/g, '');
  if (!compact) return null;
  return compact.includes(':') ? decodeHex(compact) : decodeGameGenie(compact);
}

export function parseCheatList(text: string): { cheats: PrgCheat[]; rejected: number } {
  const cheats: PrgCheat[] = [];
  let rejected = 0;
  for (const line of text.split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const cheat = decodeCheat(trimmed);
    if (!cheat) {
      rejected += 1;
      continue;
    }
    if (cheats.length < MAX_CHEATS) cheats.push(cheat);
  }
  return { cheats, rejected };
}

export function applyPrgCheat(address: number, value: number, cheats: readonly PrgCheat[]): number {
  for (const cheat of cheats) {
    if (cheat.address === address && (cheat.compare == null || cheat.compare === value)) {
      return cheat.value;
    }
  }
  return value;
}
