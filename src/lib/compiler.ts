// Main-thread side of the compiler worker.
//
// Some bad programs make the compiler shut itself down instead of reporting an
// error, so a request that errors or takes too long replaces the worker.
import type { CompileResult, Language } from './compile-core';
import CompilerWorker from './compiler.worker.ts?worker';

const TIMEOUT_MS = 20_000;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (r: CompileResult) => void>();

function failAll(message: string) {
  for (const resolve of pending.values()) resolve({ ok: false, message, errors: [], problems: [] });
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new CompilerWorker();
  w.onmessage = (e: MessageEvent<{ id: number; result: CompileResult }>) => {
    const resolve = pending.get(e.data.id);
    pending.delete(e.data.id);
    resolve?.(e.data.result);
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
 * frames are.
 */
export function compileInWorker(source: string, language: Language = 'bas', measure = false): Promise<CompileResult> {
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
    getWorker().postMessage({ id, source, language, measure });
  });
}
