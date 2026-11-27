// Calls the batari Basic compiler (batari-basic, GPL-3.0) and normalises its
// result. Used directly by tests in Node and from a web worker in the browser.
// @ts-expect-error - batari-basic ships without type definitions.
import compileBasic from 'batari-basic';

export interface CompileSuccess {
  ok: true;
  rom: Uint8Array;
  /** Cartridge space in bytes. */
  romBytesUsed: number;
  romBytesFree: number;
  listing: string;
  symbols: string;
}

export interface CompileFailure {
  ok: false;
  message: string;
  errors: string[];
}

export type CompileResult = CompileSuccess | CompileFailure;

export function compile(source: string): CompileResult {
  try {
    const out = compileBasic(source);
    const rom: Uint8Array = out.output;
    const used: number = out.stats?.rom?.bytesUsed ?? rom.length;
    const free: number = out.stats?.rom?.bytesLeft ?? 0;
    return {
      ok: true,
      rom: new Uint8Array(rom),
      romBytesUsed: used,
      romBytesFree: free,
      listing: String(out.listings ?? ''),
      symbols: String(out.symbolmap ?? ''),
    };
  } catch (e) {
    const err = e as Error & { errors?: unknown[] };
    const errors = (err.errors ?? []).map((x) =>
      typeof x === 'string' ? x : JSON.stringify(x),
    );
    const message = String(err.message ?? err).split('\n')[0];
    return { ok: false, message, errors };
  }
}
