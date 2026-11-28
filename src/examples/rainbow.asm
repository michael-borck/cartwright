; The smallest whole program: a rainbow that scrolls.
;
; The Atari 2600 has no memory for the picture. The program has to stay in
; step with the TV and say what colour each line is while that line is being
; drawn. One picture is 262 lines, and this program counts every one of them:
;
;     3 lines   telling the TV that a new picture starts
;    37 lines   blank, above the picture
;   192 lines   the picture
;    30 lines   blank, below the picture
;
; Things to try:
;   - change 192 to 100 and read the "Lines per frame" note under the code
;   - store to COLUPF instead of COLUBK (nothing shows: there is no playfield)
;   - take out "inc offset" to stop the scrolling

	processor 6502
	include "vcs.h"
	include "macro.h"

; A name for one byte of memory. Memory runs from $80 to $ff.
offset	equ $80

	seg code
	org $f000		; a 4K cartridge starts at address $f000

start
	CLEAN_START		; a macro from macro.h: clears memory and the chips

frame
	; 1. Three lines with VSYNC switched on tell the TV to start a picture.
	lda #2
	sta VSYNC
	sta WSYNC		; WSYNC waits for the TV to finish the line
	sta WSYNC
	sta WSYNC
	lda #0
	sta VSYNC

	; 2. Thirty-seven blank lines. A real game does its thinking here.
	lda #2
	sta VBLANK		; picture off
	ldx #37
top
	sta WSYNC
	dex
	bne top
	lda #0
	sta VBLANK		; picture on

	; 3. The picture: 192 lines, each a different colour.
	inc offset		; one step further every frame, which is the scrolling
	ldx #192
line
	txa			; the line number...
	clc
	adc offset		; ...plus the scroll...
	sta COLUBK		; ...is the background colour of this line
	sta WSYNC
	dex
	bne line

	; 4. Thirty blank lines below the picture.
	lda #2
	sta VBLANK
	ldx #30
bottom
	sta WSYNC
	dex
	bne bottom

	jmp frame		; and the next picture begins

; The last four bytes of the cartridge say where the program starts.
	org $fffc
	.word start
	.word start
