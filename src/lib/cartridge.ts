// Cartridge sizes for batari Basic programs.
//
// A 2600 can see 4K of cartridge at a time. A bigger cartridge is several 4K
// pieces called banks, with a chip that swaps one in for another. batari Basic
// does the swapping when a program starts with "set romsize 8k" (or 16k, 32k).
//
// Nothing here needs the compilers, so pages can use it without loading them.

export type CartridgeSize = '2k' | '4k' | '8k' | '16k' | '32k';

export interface Cartridge {
  size: CartridgeSize;
  bytes: number;
  /** How many 4K banks. 1 for a 2K or 4K cartridge, which has no bank switching. */
  banks: number;
  /** True when the cartridge carries 128 bytes of extra memory ("8kSC"). */
  extraMemory: boolean;
  /** The line the size is set on, counting from 1. 0 when the program does not say. */
  line: number;
}

const BYTES: Record<CartridgeSize, number> = { '2k': 2048, '4k': 4096, '8k': 8192, '16k': 16384, '32k': 32768 };
const SIZE_LINE = /^(\s*)set\s+romsize\s+(2|4|8|16|32)k(SC)?\b/i;

/** "4K", "8K" and so on, from a size in bytes. */
export function sizeName(bytes: number): string {
  return `${Math.round(bytes / 1024)}K`;
}

/** The cartridge a batari Basic program asks for. 4K unless it says otherwise. */
export function cartridgeOf(source: string): Cartridge {
  const lines = source.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const found = SIZE_LINE.exec(lines[i]);
    if (!found) continue;
    const size = `${found[2]}k` as CartridgeSize;
    return { size, bytes: BYTES[size], banks: Math.max(1, BYTES[size] / 4096), extraMemory: Boolean(found[3]), line: i + 1 };
  }
  return { size: '4k', bytes: 4096, banks: 1, extraMemory: false, line: 0 };
}

/** The next size up, or null when the cartridge is already the biggest batari Basic makes. */
export function nextSizeUp(bytes: number): CartridgeSize | null {
  if (bytes < 8192) return '8k';
  if (bytes < 16384) return '16k';
  if (bytes < 32768) return '32k';
  return null;
}

const isComment = (line: string) => {
  const text = line.trim();
  return text === '' || text.startsWith(';') || /^rem\b/i.test(text);
};

/**
 * Returns the program asking for a cartridge of the given size. An existing
 * "set romsize" line is changed where it stands. Otherwise a new line goes in
 * above the first line of the program that is not a comment.
 */
export function setCartridge(source: string, size: CartridgeSize): string {
  const lines = source.split('\n');
  const at = lines.findIndex((line) => SIZE_LINE.test(line));
  if (at >= 0) {
    // Extra memory only exists on cartridges of 8K and up.
    lines[at] = lines[at].replace(SIZE_LINE, (_all, indent: string, _old: string, sc?: string) => {
      const keep = sc && BYTES[size] >= 8192 ? 'SC' : '';
      return `${indent || ' '}set romsize ${size}${keep}`;
    });
    return lines.join('\n');
  }
  const first = lines.findIndex((line) => !isComment(line));
  lines.splice(first < 0 ? lines.length : first, 0, ` set romsize ${size}`);
  return lines.join('\n');
}
