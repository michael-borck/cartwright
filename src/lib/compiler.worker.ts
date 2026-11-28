// Web worker that builds cartridges off the main thread.
import { buildAndMeasure, type Language } from './compile-core';

interface Request {
  id: number;
  source: string;
  language?: Language;
  measure?: boolean;
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const { id, source, language = 'bas', measure = false } = event.data;
  const result = await buildAndMeasure(source, language, measure);
  // The ROM is copied, not handed over, because the frame check may still hold it.
  (self as unknown as Worker).postMessage({ id, result });
};
