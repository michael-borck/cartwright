// The emulator as the app uses it, with the worker Vite bundles beside the app.
import { EmulatorCore } from './emulator-core';
import workerUrl from './emulator.worker.ts?worker&url';

export class Emulator extends EmulatorCore {
  constructor(canvas: HTMLCanvasElement, keyboardTarget: HTMLElement) {
    super(canvas, keyboardTarget, workerUrl);
  }
}
