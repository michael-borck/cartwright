// The shelf of programs on the Code tab.
import { describe, expect, it } from 'vitest';
import { addProgram, freeName, languageOfProgram, starterShelf } from './programs';

describe('the program shelf', () => {
  it('starts with one example, open', () => {
    const shelf = starterShelf();
    expect(shelf.programs).toHaveLength(1);
    expect(shelf.current).toBe(shelf.programs[0].id);
    expect(languageOfProgram(shelf.programs[0])).toBe('bas');
  });

  it('never gives two programs the same name', () => {
    const shelf = starterShelf();
    const first = addProgram(shelf, 'game.asm', '');
    const second = addProgram(shelf, 'game.asm', '');
    const third = addProgram(shelf, 'GAME.asm', '');
    expect(first.name).toBe('game.asm');
    expect(second.name).toBe('game 2.asm');
    expect(third.name).toBe('GAME 3.asm');
    expect(shelf.current).toBe(third.id);
  });

  it('cleans up names a file system would refuse', () => {
    const shelf = starterShelf();
    expect(freeName(shelf, 'my/odd:name.bas')).toBe('my-odd-name.bas');
    expect(freeName(shelf, '   ')).toBe('program.bas');
    expect(freeName(shelf, 'notes')).toBe('notes.bas');
  });

  it('tells the language from the name', () => {
    const shelf = starterShelf();
    expect(languageOfProgram(addProgram(shelf, 'kernel.asm', ''))).toBe('asm');
  });
});
