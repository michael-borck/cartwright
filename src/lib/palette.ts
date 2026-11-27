// The 2600's NTSC colours, taken from the emulator itself so the editor shows
// exactly what the Play window will draw.
//
// A 2600 colour value is one byte: the high 4 bits pick a hue (16), the next 3
// bits pick a brightness (8), and the lowest bit is ignored. That gives 128
// colours, written in batari Basic as $00, $02, ... $FE.
import { NTSC } from '6502.ts/lib/machine/stella/tia/palette';

export const HUES = 16;
export const LUMAS = 8;

/** CSS colour (#rrggbb) for a 2600 colour value. */
export function cssColor(value: number): string {
  // Palette entries are 0xAABBGGRR.
  const abgr = NTSC[(value & 0xff) >>> 1];
  const r = abgr & 0xff;
  const g = (abgr >>> 8) & 0xff;
  const b = (abgr >>> 16) & 0xff;
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
}

/** Raw emulator pixel value (0xAABBGGRR) for a 2600 colour value. Used by tests. */
export function pixelValue(value: number): number {
  return NTSC[(value & 0xff) >>> 1];
}

/** Colour value written the way batari Basic expects, e.g. $1E. */
export function basicHex(value: number): string {
  return '$' + (value & 0xfe).toString(16).toUpperCase().padStart(2, '0');
}

export function colorValue(hue: number, luma: number): number {
  return ((hue & 0x0f) << 4) | ((luma & 0x07) << 1);
}
