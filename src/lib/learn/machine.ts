// One place that reaches into the 6502.ts emulator (MIT) for things beyond
// its public embedding API: building a console from a ROM, identifying a
// cartridge, and the CPU's instruction table.
//
// 6502.ts ships CommonJS files with only a default export, and bundlers wrap
// those in different ways, so each import is unwrapped until the real value.
import * as BoardModule from '6502.ts/lib/machine/stella/Board';
import * as ConfigModule from '6502.ts/lib/machine/stella/Config';
import * as FactoryModule from '6502.ts/lib/machine/stella/cartridge/CartridgeFactory';
import * as DetectorModule from '6502.ts/lib/machine/stella/cartridge/CartridgeDetector';
import * as InfoModule from '6502.ts/lib/machine/stella/cartridge/CartridgeInfo';
import * as InstructionModule from '6502.ts/lib/machine/cpu/Instruction';

function unwrap<T>(module: unknown): T {
  let value = module as { default?: unknown };
  while (value && typeof value === 'object' && 'default' in value) value = value.default as { default?: unknown };
  return value as unknown as T;
}

const Board = unwrap<typeof BoardModule.default>(BoardModule);
const Config = unwrap<typeof ConfigModule.default>(ConfigModule);
const CartridgeFactory = unwrap<typeof FactoryModule.default>(FactoryModule);
const CartridgeDetector = unwrap<typeof DetectorModule.default>(DetectorModule);
const CartridgeInfo = unwrap<typeof InfoModule.default>(InfoModule);

/** The CPU's 256 opcodes: what each does and how it finds its operand. */
export const Instruction = unwrap<typeof InstructionModule.default>(InstructionModule);

export type Console = InstanceType<typeof Board>;

/** The video chip, with the two internals the capture code reads. */
export interface VideoChip {
  write(address: number, value: number): void;
  /** Horizontal position on the current TV line, 0-227. */
  _hctr: number;
}

/** A powered-on NTSC console with this cartridge in it. */
export async function createConsole(rom: Uint8Array): Promise<Console> {
  const cartridge = await new CartridgeFactory().createCartridge(rom);
  // TvMode is a TypeScript const enum (erased at runtime); 0 is NTSC.
  const board = new Board(Config.create({ tvMode: 0 as ConfigModule.default.TvMode }), cartridge);
  return board;
}

export function videoChip(console: Console): VideoChip {
  return (console as unknown as { _tia: VideoChip })._tia;
}

/** A short description of the cartridge type, such as "plain 4k". */
export function describeCartridge(rom: Uint8Array): string {
  try {
    return CartridgeInfo.describeCartridgeType(new CartridgeDetector().detectCartridgeType(rom));
  } catch {
    return 'unknown';
  }
}
