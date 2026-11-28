// Asks an AI model to explain a cartridge's program in plain words.
// Optional: the Learn tab's built-in notes work without it.
import { DEFAULT_ANTHROPIC_MODEL } from './models';
import { askOpenAiText } from './openai-compatible';
import { AiError, type AskOptions } from './types';
import type { AiSettings } from './index';

export interface ProgramToExplain {
  /** What Cartwright worked out by itself, as plain sentences. */
  facts: string[];
  /** The assembly listing, without data tables. */
  listing: string;
}

export interface Explanation {
  text: string;
  /** True when the listing was too long to send whole. */
  shortened: boolean;
}

// How much listing to send, in characters. Models running on a home computer
// usually take in far less at once than hosted ones.
const LIMIT = { anthropic: 160_000, openai: 24_000 };

const SYSTEM = `You explain Atari 2600 programs to a curious beginner who cannot read assembly language.

You are given a listing that a tool produced automatically from a cartridge file, plus a few facts the tool is sure of. The listing has limits you must keep in mind: labels are just addresses, memory locations are named ram_80 to ram_FF with no hint of what they hold, and some code may be missing because the tool only follows jumps it can see.

Write a short, friendly explanation in plain words:

1. One paragraph on what the program appears to do overall.
2. How it builds each TV picture: where it signals a new frame, where it does its thinking, and where it draws line by line. Point to the labels or addresses so the reader can find each part.
3. How it reads the controls, makes sound, and tells when things touch, if it does.
4. Two or three things worth noticing, such as a clever trick or how a sprite is positioned.
5. What you could not work out.

Rules:
- Say "probably" or "it looks like" when you are inferring, and say plainly when you cannot tell. Never invent details that are not in the listing.
- Explain any technical word the first time you use it.
- Describe what the code does; do not guess which published game it is.
- Plain text only. Short paragraphs. Put each heading on its own line. No tables, no code blocks.
- Keep it under 500 words.`;

export async function explainProgram(settings: AiSettings, program: ProgramToExplain, options: AskOptions = {}): Promise<Explanation> {
  const limit = LIMIT[settings.provider];
  let listing = program.listing;
  const shortened = listing.length > limit;
  if (shortened) listing = listing.slice(0, listing.lastIndexOf('\n', limit));

  const user = [
    'Facts the tool is sure of:',
    ...program.facts.map((fact) => `- ${fact}`),
    '',
    shortened ? 'The listing (only the first part; the rest was too long to include):' : 'The listing:',
    '',
    listing,
  ].join('\n');

  let text: string;
  if (settings.provider === 'anthropic') {
    const { askAnthropicText } = await import('./anthropic');
    text = await askAnthropicText(settings.anthropicKey, settings.anthropicModel.trim() || DEFAULT_ANTHROPIC_MODEL, SYSTEM, user, options);
  } else {
    text = await askOpenAiText(settings.openaiBaseUrl, settings.openaiKey, settings.openaiModel, SYSTEM, user, options);
  }
  if (!text.trim()) throw new AiError('The model sent back an empty answer. Try again.');
  return { text: text.trim(), shortened };
}
