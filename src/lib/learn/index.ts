// Main-thread side of the Learn worker.
import type { Analysis } from './analyze';
import LearnWorker from './learn.worker.ts?worker';

export type { Analysis } from './analyze';

const TIMEOUT_MS = 60_000;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (a: Analysis) => void; reject: (e: Error) => void }>();

function stop(reason: string) {
  worker?.terminate();
  worker = null;
  for (const p of pending.values()) p.reject(new Error(reason));
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new LearnWorker();
  w.onmessage = (e: MessageEvent<{ id: number; analysis?: Analysis; error?: string }>) => {
    const p = pending.get(e.data.id);
    pending.delete(e.data.id);
    if (!p) return;
    if (e.data.analysis) p.resolve(e.data.analysis);
    else p.reject(new Error(e.data.error ?? 'Something went wrong while reading the file.'));
  };
  w.onerror = (e) => {
    e.preventDefault();
    stop('Reading the file stopped unexpectedly.');
  };
  worker = w;
  return w;
}

/** Studies a cartridge file: its assembly, a plain-words summary, and what it draws. */
export function analyzeInWorker(rom: Uint8Array, name: string): Promise<Analysis> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (pending.has(id)) stop('Reading the file took too long and was stopped.');
    }, TIMEOUT_MS);
    pending.set(id, {
      resolve: (a) => {
        clearTimeout(timer);
        resolve(a);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    // Send a copy, so the caller can still play the ROM.
    getWorker().postMessage({ id, rom: new Uint8Array(rom), name });
  });
}
