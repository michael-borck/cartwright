// Web worker that studies a cartridge file off the main thread: watching it
// run for a few seconds takes about a second of solid work.
import { analyzeRom } from './analyze';

interface Request {
  id: number;
  rom: Uint8Array;
  name: string;
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const { id, rom, name } = event.data;
  try {
    const analysis = await analyzeRom(rom, name);
    (self as unknown as Worker).postMessage({ id, analysis });
  } catch (error) {
    (self as unknown as Worker).postMessage({ id, error: String((error as Error).message ?? error) });
  }
};
