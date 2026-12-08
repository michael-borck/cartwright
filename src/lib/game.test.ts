// End-to-end tests: project -> batari Basic -> ROM -> emulator -> screen pixels.
import { describe, expect, it } from 'vitest';
import { generate, spawnPoints, spriteHitsWall, TooManyVariablesError } from './codegen';
import { compile, type CompileSuccess } from './compile-core';
import { findColor, picture, startHeadless, NTSC_SCANLINES, type Frame, type HeadlessGame } from './headless';
import { pixelValue } from './palette';
import {
  defaultProject,
  emptyRows,
  newAction,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  type Action,
  type ActionType,
  type Behavior,
  type Pace,
  type Project,
  type TriggerType,
} from './project';
import { normalize } from './storage';

function build(project: Project): CompileSuccess {
  const result = compile(generate(project).source);
  if (!result.ok) throw new Error(`${result.message}\n${result.errors.join('\n')}`);
  return result;
}

const play = async (project: Project): Promise<HeadlessGame> => startHeadless(build(project).rom);

const act = (type: ActionType, extra: Partial<Action> = {}): Action => ({ ...newAction(type), ...extra });
const rule = (type: TriggerType, then: Action[], seconds = 1) => ({ id: `${type}-${then.length}`, when: { type, seconds, score: 100, edge: 'top' as const }, then });

/** The starter room with just the player: no second sprite, rules or lives. */
function bare(): Project {
  const p = defaultProject();
  p.enemy.enabled = false;
  p.rules = [];
  p.lives = 0;
  return p;
}

/** An empty screen and a sprite shaped like a staircase. */
function staircaseProject(): Project {
  const p = bare();
  p.playfield = emptyRows(PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  p.solidWalls = false;
  p.player.sprite.rows = [
    [true, false, false, false, false, false, false, false],
    [true, true, false, false, false, false, false, false],
    [true, true, true, false, false, false, false, false],
    [true, true, true, true, true, true, true, true],
  ];
  p.player.startX = 60;
  p.player.startY = 50;
  p.player.speed = 2;
  return p;
}

// Where batari Basic's standard kernel draws playfield block (col, row), in
// screen pixels. Measured from the emulator: a 16-pixel border on the left,
// blocks 4 pixels wide, rows 16 scanlines tall starting at scanline 4.
const blockRect = (col: number, row: number) => ({ x: 16 + col * 4, y: 4 + row * 16, w: 4, h: 16 });

/** Names the first wall block that has sprite-coloured pixels drawn inside it. */
function insideWall(project: Project, frame: Frame, color: number): string | null {
  const sprite = pixelValue(color);
  for (let row = 0; row < PLAYFIELD_HEIGHT; row++) {
    for (let col = 0; col < PLAYFIELD_WIDTH; col++) {
      if (!project.playfield[row][col]) continue;
      const r = blockRect(col, row);
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (frame.pixels[y * frame.width + x] === sprite) return `block (${col}, ${row}) at pixel (${x}, ${y})`;
        }
      }
    }
  }
  return null;
}

// The strip under the playfield: life pips on the left, score digits to the right.
const SCORE_TOP = 180;
const DIGITS_LEFT = 56;

function countPixels(frame: Frame, color: number, x0: number, x1: number, y0 = SCORE_TOP, y1 = frame.height) {
  const pixel = pixelValue(color);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (frame.pixels[y * frame.width + x] === pixel) n++;
  return n;
}

/** Lives showing: each pip is 4 pixels wide and 7 scanlines tall. */
const livesShown = (p: Project, frame: Frame) => countPixels(frame, p.scoreColor, 0, DIGITS_LEFT) / 28;

/** A fingerprint of the score digits, to tell whether the score changed. */
function scoreDigits(p: Project, frame: Frame): string {
  const pixel = pixelValue(p.scoreColor);
  let s = '';
  for (let y = SCORE_TOP; y < frame.height; y++) {
    for (let x = DIGITS_LEFT; x < frame.width; x++) s += frame.pixels[y * frame.width + x] === pixel ? '#' : '.';
  }
  return s;
}

describe('code generator', () => {
  it('lists sprite rows bottom first, as batari Basic expects', () => {
    const { source } = generate(staircaseProject());
    const rows = source.split('player0:')[1].split('end')[0].trim().split('\n').map((s) => s.trim());
    expect(rows).toEqual(['%11111111', '%11100000', '%11000000', '%10000000']);
  });

  it('trims empty rows at the bottom of the sprite', () => {
    const p = staircaseProject();
    p.player.sprite.rows.push(Array(8).fill(false), Array(8).fill(false));
    expect(generate(p).spriteHeight).toBe(4);
  });

  it('keeps the start position on screen', () => {
    const p = staircaseProject();
    p.player.startX = 500;
    p.player.startY = -3;
    const { source } = generate(p);
    expect(source).toContain('player0x = 152 : player0y = 4');
  });

  it('picks random places that are clear of walls and spread out', () => {
    const p = defaultProject();
    const points = spawnPoints(p.playfield, 8, { x: 80, y: 44 });
    expect(points).toHaveLength(16);
    for (const pt of points) expect(spriteHitsWall(p.playfield, pt.x, pt.y, 8), `${pt.x},${pt.y}`).toBe(false);
    expect(new Set(points.map((pt) => `${pt.x},${pt.y}`)).size).toBeGreaterThan(12);
    const xs = points.map((pt) => pt.x);
    const ys = points.map((pt) => pt.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(60);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(30);
  });

  it('warns about rules that cannot work', () => {
    const p = defaultProject();
    p.enemy.enabled = false;
    expect(generate(p).warnings.join(' ')).toContain('switched off');
    const q = defaultProject();
    q.lives = 0;
    expect(generate(q).warnings.join(' ')).toContain('lives are set to 0');
  });

  it('refuses a game that needs more than 26 variables', () => {
    const p = defaultProject();
    for (let i = 0; i < 20; i++) p.rules.push(rule('timer', [act('score')], i + 1));
    expect(() => generate(p)).toThrow(TooManyVariablesError);
  });

  it('opens a project saved by the first version without adding a ghost to it', () => {
    const old = { schema: 1, name: 'Old', player: defaultProject().player } as unknown as Project;
    const p = normalize(old);
    expect(p.schema).toBe(2);
    expect(p.enemy.enabled).toBe(false);
    expect(p.rules).toEqual([]);
    expect(p.lives).toBe(0);
    expect(build(p).rom.length).toBe(4096);
  });

  it('compiles every way the second sprite can move, with and without solid walls', () => {
    for (const walls of [true, false]) {
      for (const behavior of ['still', 'chase', 'patrol-h', 'patrol-v'] as Behavior[]) {
        for (const pace of ['slow', 'medium', 'fast'] as Pace[]) {
          const p = defaultProject();
          p.solidWalls = walls;
          p.enemy.behavior = behavior;
          p.enemy.pace = pace;
          p.enemy.name = 'Bad: "name" <1>';
          const result = compile(generate(p).source);
          expect(result.ok, `${behavior} ${pace} walls=${walls}: ${!result.ok && result.errors.join('; ')}`).toBe(true);
        }
      }
    }
  });
});

describe('built game', () => {
  it('compiles the starter project into a 4K cartridge with space left', () => {
    const result = build(defaultProject());
    expect(result.rom.length).toBe(4096);
    expect(result.romBytesFree).toBeGreaterThan(1000);
  });

  it('draws the background with no gaps between rows', async () => {
    const p = bare();
    const frame = (await play(p)).runFrames(5);
    const wall = pixelValue(p.playfieldColor);
    // The left wall is column 0 in every row: one unbroken stripe, 11 rows x 16
    // scanlines (the bottom row is one scanline shorter). Without the
    // no_blank_lines kernel option there is a gap at every row boundary.
    const missing: number[] = [];
    for (let y = 4; y < 4 + 11 * 16 - 1; y++) {
      if (frame.pixels[y * frame.width + 17] !== wall) missing.push(y);
    }
    expect(missing, 'scanlines where the left wall has a gap').toEqual([]);
  });

  it('draws the sprite the right way up, in its colour', async () => {
    const p = staircaseProject();
    const frame = (await play(p)).runFrames(10);
    const color = pixelValue(p.player.sprite.color);
    const box = findColor(frame, color);
    expect(box, 'sprite not found on screen').not.toBeNull();
    const art = picture(frame, color, { x: box!.minX, y: box!.minY, w: 8, h: box!.maxY - box!.minY + 1 });
    // Each sprite row is two scanlines tall in batari Basic's standard kernel.
    expect(art).toBe(
      ['#.......', '#.......', '##......', '##......', '###.....', '###.....', '########', '########'].join('\n'),
    );
  });

  it('moves the sprite with the joystick', async () => {
    const p = staircaseProject();
    const game = await play(p);
    const color = pixelValue(p.player.sprite.color);
    const before = findColor(game.runFrames(5), color)!;

    game.hold('right');
    const afterRight = findColor(game.runFrames(10), color)!;
    game.releaseAll();
    expect(afterRight.minX).toBeGreaterThan(before.minX + 10);

    game.hold('down');
    const afterDown = findColor(game.runFrames(10), color)!;
    game.releaseAll();
    expect(afterDown.minY).toBeGreaterThan(afterRight.minY + 10);
  });

  it('stops at the edge of the screen', async () => {
    const p = staircaseProject();
    p.player.speed = 4;
    const game = await play(p);
    const color = pixelValue(p.player.sprite.color);
    game.hold('left');
    game.hold('up');
    const box = findColor(game.runFrames(120), color);
    expect(box, 'sprite left the screen').not.toBeNull();
    // Whole sprite still visible: 8 pixels wide, 4 rows of 2 scanlines.
    expect(box!.maxX - box!.minX + 1).toBe(8);
    expect(box!.maxY - box!.minY + 1).toBe(8);
  });

  for (const direction of ['left', 'right', 'up', 'down'] as const) {
    it(`solid walls stop the player walking ${direction}`, async () => {
      const p = bare();
      p.player.startX = 77;
      p.player.startY = 50;
      p.player.speed = 3;
      const game = await play(p);
      const sprite = pixelValue(p.player.sprite.color);
      const start = findColor(game.runFrames(3), sprite)!;
      game.hold(direction);
      let box = start;
      for (let i = 0; i < 120; i++) {
        const frame = game.runFrames(1);
        const inside = insideWall(p, frame, p.player.sprite.color);
        expect(inside, `frame ${i}: sprite drawn inside a wall, ${inside}`).toBeNull();
        box = findColor(frame, sprite)!;
        expect(box, `frame ${i}: sprite vanished`).not.toBeNull();
      }
      // It should have walked until it was close to the wall, not stopped early.
      const moved = {
        left: start.minX - box.minX,
        right: box.maxX - start.maxX,
        up: start.minY - box.minY,
        down: box.maxY - start.maxY,
      }[direction];
      expect(moved).toBeGreaterThan(20);
      const gap = {
        left: box.minX - (16 + 4),
        right: 16 + 31 * 4 - 1 - box.maxX,
        up: box.minY - (4 + 16),
        down: 4 + 10 * 16 - 1 - box.maxY,
      }[direction];
      expect(gap, 'stopped too far from the wall').toBeLessThan(direction === 'up' || direction === 'down' ? 8 : 4);
    });
  }

  it('walks round a wall corner without getting inside it', async () => {
    const p = bare();
    p.player.speed = 2;
    const game = await play(p);
    // Up and right from the start runs into the block at columns 8-11, row 3.
    for (const [a, b] of [['up', 'right'], ['down', 'right'], ['up', 'left'], ['down', 'left']] as const) {
      game.hold(a);
      game.hold(b);
      for (let i = 0; i < 90; i++) {
        const inside = insideWall(p, game.runFrames(1), p.player.sprite.color);
        expect(inside, `${a}+${b} frame ${i}: ${inside}`).toBeNull();
      }
      game.releaseAll();
    }
  });
});

describe('second sprite', () => {
  /** The starter room with a still second sprite and no rules. */
  function withEnemy(behavior: Behavior, pace: Pace = 'medium'): Project {
    const p = defaultProject();
    p.rules = [];
    p.lives = 0;
    p.enemy.behavior = behavior;
    p.enemy.pace = pace;
    return p;
  }

  it('is drawn in its own colour at its start position', async () => {
    const p = withEnemy('still');
    const frame = (await play(p)).runFrames(5);
    const player = findColor(frame, pixelValue(p.player.sprite.color))!;
    const enemy = findColor(frame, pixelValue(p.enemy.sprite.color))!;
    expect(enemy, 'second sprite not drawn').not.toBeNull();
    // Both use the same coordinates: screen x is one less than the sprite's x.
    expect(player.minX).toBe(p.player.startX - 1);
    expect(enemy.minX).toBe(p.enemy.startX - 1);
    expect(enemy.minY).toBe(player.minY);
  });

  it('chases the player', async () => {
    const p = withEnemy('chase');
    const game = await play(p);
    const enemyColor = pixelValue(p.enemy.sprite.color);
    const start = findColor(game.runFrames(3), enemyColor)!;
    // Walk down and left; the ghost should follow on both axes.
    game.hold('down');
    const later = findColor(game.runFrames(60), enemyColor)!;
    expect(later.minX).toBeLessThan(start.minX - 15);
    expect(later.minY).toBeGreaterThan(start.minY + 10);
  });

  it('is stopped by walls when it chases', async () => {
    const p = withEnemy('chase', 'fast');
    // A wall from top to bottom between the two sprites.
    for (let r = 0; r < PLAYFIELD_HEIGHT; r++) p.playfield[r][16] = true;
    const game = await play(p);
    for (let i = 0; i < 300; i++) {
      const frame = game.runFrames(1);
      const inside = insideWall(p, frame, p.enemy.sprite.color);
      expect(inside, `frame ${i}: ${inside}`).toBeNull();
      const box = findColor(frame, pixelValue(p.enemy.sprite.color))!;
      expect(box.minX, `frame ${i}: went through the wall`).toBeGreaterThanOrEqual(16 + 17 * 4);
    }
  });

  for (const [behavior, axis] of [['patrol-h', 'X'], ['patrol-v', 'Y']] as const) {
    for (const pace of ['slow', 'fast'] as Pace[]) {
      it(`${behavior} (${pace}) walks from wall to wall and turns round`, async () => {
        const p = withEnemy(behavior, pace);
        p.enemy.startX = 77;
        const game = await play(p);
        const color = pixelValue(p.enemy.sprite.color);
        let lo = Infinity;
        let hi = -Infinity;
        for (let i = 0; i < 700; i++) {
          const frame = game.runFrames(1);
          const inside = insideWall(p, frame, p.enemy.sprite.color);
          expect(inside, `frame ${i}: ${inside}`).toBeNull();
          const box = findColor(frame, color)!;
          lo = Math.min(lo, axis === 'X' ? box.minX : box.minY);
          hi = Math.max(hi, axis === 'X' ? box.maxX : box.maxY);
        }
        if (axis === 'X') {
          expect(lo).toBeLessThan(16 + 4 + 3);
          expect(hi).toBeGreaterThan(16 + 31 * 4 - 4);
        } else {
          expect(lo).toBeLessThan(4 + 16 + 6);
          expect(hi).toBeGreaterThan(4 + 10 * 16 - 6);
        }
      });
    }
  }
});

describe('rules', () => {
  /** Player and a still second sprite 28 pixels apart, with the given rules. */
  function meeting(rules: Project['rules'], lives = 3): Project {
    const p = defaultProject();
    p.enemy.behavior = 'still';
    p.enemy.startX = p.player.startX + 28;
    p.lives = lives;
    p.rules = rules;
    return p;
  }

  it('starter game: touching the ghost costs a life, three touches end the game, fire restarts', async () => {
    const p = meeting(defaultProject().rules.filter((r) => r.when.type !== 'timer'));
    const game = await play(p);
    const playerColor = pixelValue(p.player.sprite.color);
    expect(livesShown(p, game.runFrames(5))).toBe(3);

    // Walk right into the ghost again and again.
    game.hold('right');
    const seen: number[] = [3];
    for (let i = 0; i < 200; i++) {
      const lives = livesShown(p, game.runFrames(1));
      if (lives !== seen[seen.length - 1]) seen.push(lives);
    }
    expect(seen).toEqual([3, 2, 1, 0]);

    // Game over: the player is back at the start and no longer moves.
    const frozen = findColor(game.runFrames(1), playerColor)!;
    expect(findColor(game.runFrames(30), playerColor)!.minX).toBe(frozen.minX);
    expect(frozen.minX).toBe(p.player.startX - 1);

    // Fire starts a new game.
    game.releaseAll();
    game.runFrames(60);
    game.hold('fire');
    game.runFrames(3);
    game.releaseAll();
    expect(livesShown(p, game.runFrames(3))).toBe(3);
    game.hold('right');
    expect(findColor(game.runFrames(10), playerColor)!.minX).toBeGreaterThan(frozen.minX + 5);
  });

  it('a touch counts once, however long the sprites overlap', async () => {
    const p = meeting([rule('touch', [act('score', { points: 1 })])], 0);
    const game = await play(p);
    const before = scoreDigits(p, game.runFrames(5));
    game.hold('right');
    game.runFrames(40);
    game.releaseAll();
    const touching = scoreDigits(p, game.runFrames(5));
    expect(touching).not.toBe(before);
    expect(scoreDigits(p, game.runFrames(60))).toBe(touching);
  });

  it('fire button rule runs once per press', async () => {
    const p = meeting([rule('fire', [act('score', { points: 5 })])], 0);
    const game = await play(p);
    const before = scoreDigits(p, game.runFrames(5));
    game.hold('fire');
    const pressed = scoreDigits(p, game.runFrames(5));
    expect(pressed).not.toBe(before);
    expect(scoreDigits(p, game.runFrames(40))).toBe(pressed);
    game.releaseAll();
    game.runFrames(5);
    game.hold('fire');
    expect(scoreDigits(p, game.runFrames(5))).not.toBe(pressed);
  });

  it('timer rule runs every N seconds', async () => {
    const p = meeting([rule('timer', [act('score', { points: 1 })], 2)], 0);
    const game = await play(p);
    const changes: number[] = [];
    let last = scoreDigits(p, game.runFrames(2));
    for (let frame = 3; frame < 400; frame++) {
      const now = scoreDigits(p, game.runFrames(1));
      if (now !== last) changes.push(frame);
      last = now;
    }
    expect(changes).toHaveLength(3);
    expect(changes[1] - changes[0]).toBe(120);
    expect(changes[2] - changes[1]).toBe(120);
  });

  it('hides the score when no rule uses it', async () => {
    const p = meeting([], 0);
    const frame = (await play(p)).runFrames(5);
    expect(countPixels(frame, p.scoreColor, 0, frame.width)).toBe(0);
  });

  it('moving the second sprite to a random place never puts it in a wall', async () => {
    const p = meeting([rule('touch', [act('enemy-random'), act('player-home')])], 0);
    const game = await play(p);
    const color = pixelValue(p.enemy.sprite.color);
    const places = new Set<string>();
    game.hold('right');
    for (let i = 0; i < 600; i++) {
      const frame = game.runFrames(1);
      const inside = insideWall(p, frame, p.enemy.sprite.color);
      expect(inside, `frame ${i}: ${inside}`).toBeNull();
      const box = findColor(frame, color);
      if (box) places.add(`${box.minX},${box.minY}`);
      // Chase it: head for wherever it went.
      if (box && i % 10 === 0) {
        const me = findColor(frame, pixelValue(p.player.sprite.color));
        game.releaseAll();
        if (me) {
          game.hold(box.minX > me.minX ? 'right' : 'left');
          game.hold(box.minY > me.minY ? 'down' : 'up');
        }
      }
    }
    expect(places.size).toBeGreaterThan(1);
  });
});

describe('frame timing', () => {
  // On a real 2600 the game logic must finish before the TV starts the next
  // picture. If it runs long, the frame gets extra scanlines and the picture rolls.
  it('the busiest game Cartwright can make still keeps perfect time', async () => {
    const p = defaultProject();
    const tall = Array.from({ length: 16 }, () => Array<boolean>(8).fill(true));
    p.player.sprite.rows = tall.map((r) => [...r]);
    p.enemy.sprite.rows = tall.map((r) => [...r]);
    p.player.speed = 4;
    p.lives = 4;
    const everything: Action[] = [
      act('score'), act('lose-life'), act('sound', { sound: 'boom' }), act('enemy-random'), act('player-home'),
    ];
    p.rules = [
      rule('touch', everything),
      rule('fire', [act('score'), act('sound', { sound: 'zap' }), act('enemy-home')]),
      rule('timer', [act('score')], 1),
      rule('timer', [act('score'), act('sound', { sound: 'coin' })], 2),
      rule('no-lives', [act('sound', { sound: 'boom' }), act('player-home'), act('enemy-home')]),
    ];
    for (const behavior of ['chase', 'patrol-h', 'patrol-v'] as Behavior[]) {
      p.enemy.behavior = behavior;
      p.enemy.pace = 'fast';
      const game = await play(p);
      const moves = [['left', 'up'], ['right', 'down'], ['left', 'down'], ['right', 'up']] as const;
      for (let round = 0; round < 8; round++) {
        game.releaseAll();
        for (const button of moves[round % 4]) game.hold(button);
        if (round % 2) game.hold('fire');
        game.runFrames(90);
      }
      expect([game.shortestFrame(), game.longestFrame()], behavior).toEqual([NTSC_SCANLINES, NTSC_SCANLINES]);
    }
  });
});
