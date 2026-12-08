// Types for the parts of gifenc (MIT) that Cartwright uses.
declare module 'gifenc' {
  interface FrameOptions {
    palette?: number[][];
    /** Milliseconds this frame stays on screen. */
    delay?: number;
    /** 0 loops for ever. */
    repeat?: number;
  }
  interface Encoder {
    writeFrame(index: Uint8Array, width: number, height: number, options?: FrameOptions): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(options?: { auto?: boolean }): Encoder;
}
