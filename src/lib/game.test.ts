// End-to-end tests: project -> batari Basic -> ROM -> emulator -> screen pixels.
import { describe, expect, it } from 'vitest';
import { generate } from './codegen';
import { compile, type CompileSuccess } from './compile-core';
import { findColor, picture, startHeadless, type Frame } from './headless';
import { pixelValue } from './palette';
import { defaultProject, emptyRows, PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH, type Project } from './project';

function build(project: Project): CompileSuccess {
  const result = compile(generate(project).source);
  if (!result.ok) throw new Error(`${result.message}\n${result.errors.join('\n')}`);
  return result;
}

/** A project with an empty screen and a sprite shaped like a staircase. */
function staircaseProject(): Project {
  const p = defaultProject();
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
    expect(source).toContain('player0x = 152');
    expect(source).toContain('player0y = 4');
  });
});

describe('built game', () => {
  it('compiles the starter project into a 4K cartridge with space left', () => {
    const result = build(defaultProject());
    expect(result.rom.length).toBe(4096);
    expect(result.romBytesFree).toBeGreaterThan(1000);
  });

  it('draws the background with no gaps between rows', async () => {
    const p = defaultProject();
    const frame = (await startHeadless(build(p).rom)).runFrames(5);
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
    const game = await startHeadless(build(p).rom);
    const frame = game.runFrames(10);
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
    const game = await startHeadless(build(p).rom);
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
    const game = await startHeadless(build(p).rom);
    const color = pixelValue(p.player.sprite.color);
    game.hold('left');
    game.hold('up');
    const frame = game.runFrames(120);
    const box = findColor(frame, color);
    expect(box, 'sprite left the screen').not.toBeNull();
    // Whole sprite still visible: 8 pixels wide, 4 rows of 2 scanlines.
    expect(box!.maxX - box!.minX + 1).toBe(8);
    expect(box!.maxY - box!.minY + 1).toBe(8);
  });

  // Where batari Basic's standard kernel draws playfield block (col, row), in
  // screen pixels. Measured from the emulator: a 16-pixel border on the left,
  // blocks 4 pixels wide, rows 16 scanlines tall starting at scanline 4.
  const blockRect = (col: number, row: number) => ({ x: 16 + col * 4, y: 4 + row * 16, w: 4, h: 16 });

  function spriteInsideWall(project: Project, frame: Frame): string | null {
    const sprite = pixelValue(project.player.sprite.color);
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

  for (const direction of ['left', 'right', 'up', 'down'] as const) {
    it(`solid walls stop the player walking ${direction}`, async () => {
      const p = defaultProject();
      p.player.speed = 3;
      const game = await startHeadless(build(p).rom);
      const sprite = pixelValue(p.player.sprite.color);
      const start = findColor(game.runFrames(3), sprite)!;
      game.hold(direction);
      let box = start;
      for (let i = 0; i < 120; i++) {
        const frame = game.runFrames(1);
        const inside = spriteInsideWall(p, frame);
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
});
