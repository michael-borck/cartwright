// Web worker that builds cartridges, and plays them to time their frames, off the main thread.
import { buildAndMeasure, measureFrames, type BuildOptions, type Language } from './compile-core';

interface BuildRequest {
  id: number;
  source: string;
  language?: Language;
  options?: BuildOptions;
}
/** Plays a cartridge that is already built and reports how long its frames are. */
interface PlayRequest {
  id: number;
  play: Uint8Array;
}

self.onmessage = async (event: MessageEvent<BuildRequest | PlayRequest>) => {
  const post = (message: unknown) => (self as unknown as Worker).postMessage(message);
  if ('play' in event.data) {
    post({ id: event.data.id, timing: await measureFrames(event.data.play, 0, true) });
    return;
  }
  const { id, source, language = 'bas', options = {} } = event.data;
  const result = await buildAndMeasure(source, language, options);
  // The ROM is copied, not handed over, because the frame check may still hold it.
  post({ id, result });
};
