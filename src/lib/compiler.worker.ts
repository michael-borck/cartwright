// Web worker that runs the batari Basic compiler off the main thread.
import { compile } from './compile-core';

interface Request {
  id: number;
  source: string;
}

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, source } = event.data;
  const result = compile(source);
  if (result.ok) {
    (self as unknown as Worker).postMessage({ id, result }, [result.rom.buffer]);
  } else {
    (self as unknown as Worker).postMessage({ id, result });
  }
};
