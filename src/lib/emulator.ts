// Thin wrapper around 6502.ts's embeddable emulator (Stellerator).
// Named import: the bundler maps the CommonJS default export to the wrong object.
import { Stellerator } from '6502.ts/lib/web/embedded/stellerator/Stellerator';
import workerUrl from './emulator.worker.ts?worker&url';

// Stellerator's settings are TypeScript enums of plain strings. The enum
// objects don't survive bundling reliably, so use the string values directly.
const TV_NTSC = 'ntsc' as Stellerator.TvMode;
const COMPOSITE = 'composite' as Stellerator.TvEmulation;
const QIS = 'qis' as Stellerator.ScalingMode;
const ERROR_STATE = 'error' as Stellerator.State;

export class Emulator {
  private stellerator: Stellerator;

  constructor(canvas: HTMLCanvasElement, keyboardTarget: HTMLElement) {
    this.stellerator = new Stellerator(canvas, workerUrl, {
      keyboardTarget,
      // Keep Enter/Space/P free for the editor; the console switches get buttons instead.
      fullscreenViaKeyboard: false,
      pauseViaKeyboard: false,
      resetViaKeyboard: false,
      enableGamepad: true,
      enableTouch: false,
      tvEmulation: COMPOSITE,
      scalingMode: QIS,
      phosphorLevel: 0.5,
      scanlineLevel: 0.2,
    });
  }

  async play(rom: Uint8Array): Promise<void> {
    const state = await this.stellerator.run(rom, TV_NTSC);
    if (state === ERROR_STATE) {
      throw this.stellerator.lastError() ?? new Error('The emulator could not start the game.');
    }
  }

  async stop(): Promise<void> {
    await this.stellerator.stop();
  }

  async reset(): Promise<void> {
    await this.stellerator.reset();
  }

  /** Holds the console's Reset or Select switch down (true) or lets it go (false). */
  press(which: 'reset' | 'select', down: boolean): void {
    const panel = this.stellerator.getControlPanel();
    (which === 'reset' ? panel.reset() : panel.select()).toggle(down);
  }

  /**
   * Sets a difficulty switch. "A" is the harder setting, "B" the easier one.
   * The emulator's switch reads true for B.
   */
  setDifficulty(player: 0 | 1, setting: 'A' | 'B'): void {
    const panel = this.stellerator.getControlPanel();
    (player === 0 ? panel.difficultyPlayer1() : panel.difficultyPlayer2()).toggle(setting === 'B');
  }

  difficulty(player: 0 | 1): 'A' | 'B' {
    const panel = this.stellerator.getControlPanel();
    return (player === 0 ? panel.difficultyPlayer1() : panel.difficultyPlayer2()).read() ? 'B' : 'A';
  }

  resize(): void {
    this.stellerator.resize();
  }
}
