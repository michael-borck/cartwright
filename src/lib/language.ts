// The two languages a program can be written in. Kept apart from toolchain.ts
// so that pages can ask "which language is this file?" without loading the
// compilers.

export type Language = 'bas' | 'asm';

/** Guesses the language from a file name. */
export function languageOf(fileName: string): Language {
  return /\.(asm|a|s|a26s|dasm)$/i.test(fileName) ? 'asm' : 'bas';
}
