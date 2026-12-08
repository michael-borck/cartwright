// The title screen: a picture over a one-line menu, both drawn in background
// blocks. Letters are 3 blocks wide (I is 1) and 5 tall, so a line of text
// fills the bottom 5 rows of the screen and up to 32 blocks across.
import { PLAYFIELD_WIDTH, titlePictureHeight, type Detail } from './project';

/** Rows a line of text takes. */
export const TEXT_HEIGHT = 5;

/** Cartwright's own block letters, top row first. */
const FONT: Record<string, string[]> = {
  A: ['XXX', 'X.X', 'XXX', 'X.X', 'X.X'],
  B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'],
  C: ['XXX', 'X..', 'X..', 'X..', 'XXX'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  G: ['XXX', 'X..', 'X.X', 'X.X', 'XXX'],
  H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
  I: ['X', 'X', 'X', 'X', 'X'],
  J: ['..X', '..X', '..X', 'X.X', 'XXX'],
  K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'],
  L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
  M: ['X.X', 'XXX', 'XXX', 'X.X', 'X.X'],
  N: ['XX.', 'X.X', 'X.X', 'X.X', 'X.X'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  P: ['XXX', 'X.X', 'XXX', 'X..', 'X..'],
  Q: ['XXX', 'X.X', 'X.X', 'XXX', '..X'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
  U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
  V: ['X.X', 'X.X', 'X.X', 'X.X', '.X.'],
  W: ['X.X', 'X.X', 'XXX', 'XXX', 'X.X'],
  X: ['X.X', 'X.X', '.X.', 'X.X', 'X.X'],
  Y: ['X.X', 'X.X', '.X.', '.X.', '.X.'],
  Z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
  '0': ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  '1': ['XX', '.X', '.X', '.X', '.X'],
  '2': ['XXX', '..X', 'XXX', 'X..', 'XXX'],
  '3': ['XXX', '..X', '.XX', '..X', 'XXX'],
  '4': ['X.X', 'X.X', 'XXX', '..X', '..X'],
  '5': ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  '6': ['XXX', 'X..', 'XXX', 'X.X', 'XXX'],
  '7': ['XXX', '..X', '..X', '..X', '..X'],
  '8': ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  '9': ['XXX', 'X.X', 'XXX', '..X', 'XXX'],
  '!': ['X', 'X', 'X', '.', 'X'],
  '-': ['...', '...', 'XXX', '...', '...'],
  // A space is no columns at all: with the gap either side, words sit two blocks apart.
  ' ': ['', '', '', '', ''],
};

/** The letters Cartwright can write. Anything else is left out. */
export function writable(text: string): string {
  return [...text.toUpperCase()].filter((ch) => ch in FONT).join('').replace(/\s+/g, ' ').trim();
}

/** Blocks across that a line of text needs. */
export function textWidth(text: string): number {
  const chars = [...writable(text)];
  return chars.reduce((sum, ch) => sum + FONT[ch][0].length, 0) + Math.max(0, chars.length - 1);
}

/** Text drawn in blocks, centred in the screen's width. Null if it is too wide to fit. */
export function textRows(text: string, width = PLAYFIELD_WIDTH): boolean[][] | null {
  const chars = [...writable(text)];
  const needed = textWidth(text);
  if (needed > width) return null;
  const rows = Array.from({ length: TEXT_HEIGHT }, () => Array<boolean>(width).fill(false));
  let col = Math.floor((width - needed) / 2);
  for (const ch of chars) {
    const glyph = FONT[ch];
    for (let r = 0; r < TEXT_HEIGHT; r++) {
      for (let c = 0; c < glyph[r].length; c++) if (glyph[r][c] === 'X') rows[r][col + c] = true;
    }
    col += glyph[0].length + 1;
  }
  return rows;
}

/** The picture for a name: the name in letters if it fits, else as much as fits. */
export function namePicture(name: string, detail: Detail = 'standard'): { rows: boolean[][]; cut: boolean } {
  const height = titlePictureHeight(detail);
  const blank = Array.from({ length: height }, () => Array<boolean>(PLAYFIELD_WIDTH).fill(false));
  let text = writable(name);
  let cut = false;
  while (text && textWidth(text) > PLAYFIELD_WIDTH) {
    text = text.slice(0, -1).trim();
    cut = true;
  }
  const letters = textRows(text);
  if (!letters) return { rows: blank, cut: true };
  // Letters are 5 rows; the picture may be taller, so put them in the middle.
  const top = Math.max(0, Math.floor((height - TEXT_HEIGHT) / 2));
  letters.forEach((row, r) => {
    if (top + r < height) blank[top + r] = row;
  });
  return { rows: blank, cut };
}

/** One line of the menu, and the words for each of its settings. */
export interface MenuLine {
  /** The variable that holds the setting, or null for the Start line. */
  variable: string | null;
  values: string[];
  /** The setting a new cartridge starts with. */
  start: number;
}

/** The menu a title screen shows, Start first. Each setting is offered only where it would do something. */
export function menuLines(offer: { difficulty: boolean; sound: boolean; music: boolean }): MenuLine[] {
  const lines: MenuLine[] = [{ variable: null, values: ['START'], start: 0 }];
  if (offer.difficulty) lines.push({ variable: 'level', values: ['EASY', 'MEDIUM', 'HARD'], start: 1 });
  if (offer.sound) lines.push({ variable: 'soundoff', values: ['SOUND ON', 'SOUND OFF'], start: 0 });
  if (offer.music) lines.push({ variable: 'musicoff', values: ['MUSIC ON', 'MUSIC OFF'], start: 0 });
  return lines;
}

/** The arrows beside the menu, top row first: up and down on the left, left and right on the right. */
export const UP_DOWN_ARROWS = [
  '...XX...', '..XXXX..', '.XXXXXX.', 'XXXXXXXX', '...XX...', '...XX...', '........', '........',
  '........', '........', '...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...',
];
export const LEFT_RIGHT_ARROWS = [
  '..X..X..', '..X..X..', '.XX..XX.', '.XX..XX.', 'XXX..XXX', 'XXX..XXX', '.XX..XX.', '.XX..XX.', '..X..X..', '..X..X..',
];
