// Runs a ROM in the 6502.ts emulator without a window and returns screen
// frames, so tests (and later an AI assistant) can check what a game draws.
import Board from '6502.ts/lib/machine/stella/Board';
import Config from '6502.ts/lib/machine/stella/Config';
import CartridgeFactory from '6502.ts/lib/machine/stella/cartridge/CartridgeFactory';
import type RGBASurfaceInterface from '6502.ts/lib/video/surface/RGBASurfaceInterface';

export interface Frame {
  width: number;
  height: number;
  /** One 0xAABBGGRR value per pixel, row by row. */
  pixels: Uint32Array;
}

export type Direction = 'left' | 'right' | 'up' | 'down';

export interface HeadlessGame {
  /** Run until `count` more frames have been drawn; returns the last one. */
  runFrames(count: number): Frame;
  /** Hold (or release) a joystick direction on joystick 0. */
  hold(direction: Direction, pressed?: boolean): void;
  releaseAll(): void;
}

export async function startHeadless(rom: Uint8Array): Promise<HeadlessGame> {
  const cartridge = await new CartridgeFactory().createCartridge(rom);
  // TvMode is a TypeScript const enum (erased at runtime); 0 is NTSC.
  const board = new Board(Config.create({ tvMode: 0 as Config.TvMode }), cartridge);
  const video = board.getVideoOutput();
  const width = video.getWidth();
  const height = video.getHeight();

  let frames = 0;
  let last: Frame | null = null;
  video.setSurfaceFactory((): RGBASurfaceInterface => {
    const pixels = new Uint32Array(width * height);
    const surface = {
      getWidth: () => width,
      getHeight: () => height,
      getBuffer: () => pixels,
      getByteOrder: () => 0 as RGBASurfaceInterface.ByteOrder,
      fill(value: number) {
        pixels.fill(value);
        return surface;
      },
    };
    return surface;
  });
  video.newFrame.addHandler((surface) => {
    frames++;
    last = { width, height, pixels: new Uint32Array(surface.getBuffer() as Uint32Array) };
  });
  board.boot();

  const joystick = board.getJoystick0();
  const switches = {
    left: joystick.getLeft(),
    right: joystick.getRight(),
    up: joystick.getUp(),
    down: joystick.getDown(),
  };

  return {
    runFrames(count) {
      const target = frames + count;
      // About 20,000 CPU cycles per frame; give up after 4x that per frame.
      for (let guard = 0; frames < target && guard < count * 4 + 10; guard++) {
        board.tick(20_000);
      }
      if (!last || frames < target) throw new Error('The game stopped producing frames.');
      return last;
    },
    hold(direction, pressed = true) {
      switches[direction].toggle(pressed);
    },
    releaseAll() {
      for (const s of Object.values(switches)) s.toggle(false);
    },
  };
}

/** Bounding box of all pixels of one colour, or null if none are on screen. */
export function findColor(frame: Frame, pixel: number) {
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1, count = 0;
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      if (frame.pixels[y * frame.width + x] === pixel) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return count === 0 ? null : { minX, minY, maxX, maxY, count };
}

/** ASCII picture of one colour in a frame, for readable test failures. */
export function picture(frame: Frame, pixel: number, region?: { x: number; y: number; w: number; h: number }) {
  const r = region ?? { x: 0, y: 0, w: frame.width, h: frame.height };
  const out: string[] = [];
  for (let y = r.y; y < r.y + r.h; y++) {
    let line = '';
    for (let x = r.x; x < r.x + r.w; x++) line += frame.pixels[y * frame.width + x] === pixel ? '#' : '.';
    out.push(line);
  }
  return out.join('\n');
}
