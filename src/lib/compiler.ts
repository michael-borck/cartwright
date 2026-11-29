// Main-thread side of the compiler worker.
//
// Some bad programs make the compiler shut itself down instead of reporting an
// error, so a request that errors or takes too long replaces the worker.
import type { BuildOptions, CompileResult, FrameTiming, Language } from './compile-core';
import CompilerWorker from './compiler.worker.ts?worker';

const TIMEOUT_MS = 20_000;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (r: CompileResult) => void>();
const timing = new Map<number, (t: FrameTiming | null) => void>();

function failAll(message: string) {
  for (const resolve of pending.values()) resolve({ ok: false, message, errors: [], problems: [] });
  pending.clear();
  for (const resolve of timing.values()) resolve(null);
  timing.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new CompilerWorker();
  w.onmessage = (e: MessageEvent<{ id: number; result?: CompileResult; timing?: FrameTiming }>) => {
    if (e.data.result) {
      const resolve = pending.get(e.data.id);
      pending.delete(e.data.id);
      resolve?.(e.data.result);
    } else {
      const resolve = timing.get(e.data.id);
      timing.delete(e.data.id);
      resolve?.(e.data.timing ?? null);
    }
  };
  w.onerror = (e) => {
    e.preventDefault();
    restart();
    failAll('The compiler stopped unexpectedly. Try again, and report it if it keeps happening.');
  };
  worker = w;
  return w;
}

function restart() {
  worker?.terminate();
  worker = null;
}

/**
 * Builds a cartridge from batari Basic or assembly language. With `measure`,
 * it also runs the result for about a second and reports how long its TV
 * frames are. With `grow`, a batari Basic program too big for a 4K cartridge
 * is built as an 8K one.
 */
export function compileInWorker(source: string, language: Language = 'bas', options: BuildOptions = {}): Promise<CompileResult> {
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      restart();
      resolve({ ok: false, message: 'The compiler took too long and was restarted.', errors: [], problems: [] });
    }, TIMEOUT_MS);
    pending.set(id, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
    getWorker().postMessage({ id, source, language, options });
  });
}

/**
 * Plays a built cartridge for about three seconds without showing it, pressing
 * fire and steering, and reports how long its TV frames were. Null when the
 * check could not be made. It shares the worker with building, so a build
 * asked for meanwhile waits a moment for it.
 */
export function playInWorker(rom: Uint8Array): Promise<FrameTiming | null> {
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (!timing.delete(id)) return;
      restart();
      resolve(null);
    }, TIMEOUT_MS);
    timing.set(id, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
    getWorker().postMessage({ id, play: rom });
  });
}
