// Small programs to learn from. Each is written for Cartwright, is short
// enough to read in one go, and says in its first lines what to try changing.
// A test builds every one and checks it keeps time.
import catchSource from '../examples/catch.bas?raw';
import notesSource from '../examples/notes.bas?raw';
import rainbowSource from '../examples/rainbow.asm?raw';
import spriteSource from '../examples/sprite.asm?raw';
import steerSource from '../examples/steer.bas?raw';
import wallsSource from '../examples/walls.bas?raw';
import type { Language } from './language';

export interface Example {
  id: string;
  /** The file name a copy of it gets. */
  file: string;
  title: string;
  language: Language;
  /** One or two sentences on what it teaches. */
  about: string;
  source: string;
}

export const EXAMPLES: Example[] = [
  {
    id: 'steer',
    file: 'steer.bas',
    title: 'A sprite you can steer',
    language: 'bas',
    about: 'The shortest useful batari Basic program: draw a sprite, read the joystick, show a frame, repeat.',
    source: steerSource,
  },
  {
    id: 'walls',
    file: 'walls.bas',
    title: 'Walls that stop you',
    language: 'bas',
    about: 'Draws a background and uses the console\'s own collision detection to keep the sprite out of it.',
    source: wallsSource,
  },
  {
    id: 'notes',
    file: 'notes.bas',
    title: 'Play notes with the fire button',
    language: 'bas',
    about: 'The three sound settings, a list of pitches, and how to act once for each button press.',
    source: notesSource,
  },
  {
    id: 'catch',
    file: 'catch.bas',
    title: 'Catch the coin',
    language: 'bas',
    about: 'A whole game in about forty lines: two sprites, a score, a sound and a random number.',
    source: catchSource,
  },
  {
    id: 'rainbow',
    file: 'rainbow.asm',
    title: 'A scrolling rainbow',
    language: 'asm',
    about: 'The smallest whole assembly program. It shows the 262 lines of a TV picture and how a program counts them.',
    source: rainbowSource,
  },
  {
    id: 'sprite',
    file: 'sprite.asm',
    title: 'A sprite you can steer, in assembly',
    language: 'asm',
    about: 'Adds the timer, the joystick, and the strange way the 2600 places a sprite left to right.',
    source: spriteSource,
  },
];

/** What a new, empty program starts with. */
export const BLANK: Record<Language, string> = {
  bas: ` rem A new batari Basic program.
 rem Commands start with a space. Labels, such as "main", do not.

main
 COLUBK = $90

 drawscreen
 goto main
`,
  asm: `; A new assembly program. It shows one colour and keeps time.

	processor 6502
	include "vcs.h"
	include "macro.h"

	seg code
	org $f000

start
	CLEAN_START

frame
	lda #2			; three lines that tell the TV a picture starts
	sta VSYNC
	sta WSYNC
	sta WSYNC
	sta WSYNC
	lda #0
	sta VSYNC

	ldx #37			; blank lines above the picture
top
	sta WSYNC
	dex
	bne top

	lda #$90
	sta COLUBK
	ldx #192		; the picture
line
	sta WSYNC
	dex
	bne line

	ldx #30			; blank lines below the picture
bottom
	sta WSYNC
	dex
	bne bottom

	jmp frame

	org $fffc
	.word start
	.word start
`,
};
