// Builds cartridges and checks that they keep time. Used directly by tests in
// Node and from a web worker in the browser. The real work is in toolchain.ts.
import { startHeadless, NTSC_SCANLINES } from './headless';
import { build, type BuildFailure, type BuildResult, type BuildSuccess, type Language } from './toolchain';

export { build, languageOf, type Language, type Problem } from './toolchain';
export type CompileSuccess = BuildSuccess & { timing?: FrameTiming };
export type CompileFailure = BuildFailure;
export type CompileResult = CompileSuccess | CompileFailure;

/** Builds a batari Basic program. */
export function compile(source: string): BuildResult {
  return build(source, 'bas');
}

/** How long the program's TV frames are. A steady 262 lines is the pass mark. */
export interface FrameTiming {
  /** Shortest and longest frame seen, in TV lines. 0 when the program never drew a frame. */
  shortest: number;
  longest: number;
  /** True when every frame measured was exactly 262 lines. */
  steady: boolean;
  /** Set when the program stopped or crashed while being measured. */
  stopped?: string;
}

/** Runs a cartridge without a window for about a second and measures its frames. */
export async function measureFrames(rom: Uint8Array, frames = 60): Promise<FrameTiming> {
  try {
    const game = await startHeadless(rom);
    // The first frames are the console and the program starting up.
    game.runFrames(20);
    game.forgetFrames();
    game.runFrames(frames);
    const shortest = game.shortestFrame();
    const longest = game.longestFrame();
    return { shortest, longest, steady: shortest === NTSC_SCANLINES && longest === NTSC_SCANLINES };
  } catch (e) {
    return { shortest: 0, longest: 0, steady: false, stopped: String((e as Error)?.message ?? e).split('\n')[0] };
  }
}

/** Builds, and measures the frames if asked to. */
export async function buildAndMeasure(source: string, language: Language, measure: boolean): Promise<CompileResult> {
  const result: CompileResult = build(source, language);
  if (result.ok && measure) result.timing = await measureFrames(result.rom);
  return result;
}
