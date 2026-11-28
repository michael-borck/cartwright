// The assembly listing as data and as text. Kept apart from the disassembler
// so the page can show a listing without loading the emulator.
import { hex } from './hardware';

export interface ListingLine {
  kind: 'code' | 'data' | 'note';
  /** Address in the console's memory, e.g. 0xF000. Notes have none. */
  address?: number;
  label?: string;
  /** The instruction or data, e.g. "STA WSYNC". */
  text: string;
  /** Plain words about what the line does. */
  comment?: string;
  /** How many ROM bytes the line accounts for. */
  size: number;
}

/** The listing as text. `compact` drops the picture comments and data tables, for sending to an AI model. */
export function listingText(lines: ListingLine[], options: { showData?: boolean; compact?: boolean } = {}): string {
  const showData = options.showData ?? true;
  const text: string[] = [];
  let hiddenData = 0;
  const flush = () => {
    if (hiddenData) text.push(`              ; ${hiddenData} bytes of data (pictures or tables)`);
    hiddenData = 0;
  };
  for (const line of lines) {
    if (line.kind === 'data' && !showData && !line.text.startsWith('.word')) {
      // Keep labelled data visible as a landmark even when tables are hidden.
      if (line.label) {
        flush();
        text.push(`${hex(line.address!, 4)}  ${line.label}:`);
      }
      hiddenData += line.size;
      continue;
    }
    flush();
    if (line.address === undefined) {
      text.push('', line.text, '');
      continue;
    }
    if (line.label && line.kind === 'code') text.push('');
    const label = line.label ? `${line.label}:` : '';
    const comment = line.comment && line.kind !== 'note' && !(options.compact && line.kind === 'data') ? `; ${line.comment}` : '';
    const body = line.kind === 'note' ? line.text + (line.comment ? ` (${line.comment})` : '') : line.text;
    text.push(`${hex(line.address, 4)}  ${label.padEnd(10)} ${body.padEnd(comment ? 20 : 0)}${comment}`.trimEnd());
  }
  flush();
  while (text[0] === '') text.shift();
  return text.join('\n');
}
