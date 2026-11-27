// A Cartwright project: everything the person has made, as plain data.
// The code generator turns this into batari Basic, so nothing here is code.

/** batari Basic's standard screen: 32 blocks across, 11 rows down. */
export const PLAYFIELD_WIDTH = 32;
export const PLAYFIELD_HEIGHT = 11;

/** A player sprite is always 8 pixels wide on the 2600. */
export const SPRITE_WIDTH = 8;
export const SPRITE_MAX_HEIGHT = 16;

export interface Sprite {
  /** Rows from top to bottom; each row has SPRITE_WIDTH pixels. */
  rows: boolean[][];
  /** 2600 colour value ($00-$FE). */
  color: number;
}

export interface Player {
  sprite: Sprite;
  startX: number;
  startY: number;
  /** Pixels moved per frame while the joystick is held (1-4). */
  speed: number;
}

export interface Project {
  schema: 1;
  name: string;
  backgroundColor: number;
  playfieldColor: number;
  /** PLAYFIELD_HEIGHT rows of PLAYFIELD_WIDTH blocks. */
  playfield: boolean[][];
  /** When true the player can't move through the playfield. */
  solidWalls: boolean;
  player: Player;
}

function parseRows(picture: string): boolean[][] {
  return picture
    .trim()
    .split('\n')
    .map((line) => [...line.trim()].map((ch) => ch === 'X'));
}

/** A starter project: a small figure inside a walled room. */
export function defaultProject(): Project {
  return {
    schema: 1,
    name: 'My first game',
    backgroundColor: 0x00,
    playfieldColor: 0x84,
    playfield: parseRows(`
XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
X..............................X
X..............................X
X.......XXXX........XXXX.......X
X..............................X
X..............................X
X..............................X
X.......XXXX........XXXX.......X
X..............................X
X..............................X
XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX`),
    solidWalls: true,
    player: {
      sprite: {
        color: 0x1e,
        rows: parseRows(`
...XX...
..XXXX..
...XX...
.XXXXXX.
X.XXXX.X
..XXXX..
..X..X..
.XX..XX.`),
      },
      startX: 77,
      startY: 50,
      speed: 1,
    },
  };
}

export function emptyRows(width: number, height: number): boolean[][] {
  return Array.from({ length: height }, () => Array<boolean>(width).fill(false));
}
