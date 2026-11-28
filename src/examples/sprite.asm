; A sprite you can steer, in assembly language.
;
; Two new ideas on top of the rainbow program:
;
; 1. A timer. Counting blank lines by hand breaks as soon as the thinking
;    takes a different amount of time. Real games start the console's timer,
;    do their thinking, then wait for the timer to run out.
;
; 2. Placing a sprite. Up and down is easy: draw the sprite on the lines you
;    want. Left and right is the strange part. There is no "x position" to
;    set. A sprite appears wherever the TV beam is at the moment the program
;    writes to RESP0, so the program has to wait the right length of time.
;
; Things to try:
;   - change the 1s and 0s under "shape" to redraw the sprite
;   - change HEIGHT and add rows to make it taller
;   - change "inc xpos" to two of them to move faster to the right

	processor 6502
	include "vcs.h"
	include "macro.h"

xpos	equ $80			; where the sprite is, across (0 to 152)
ypos	equ $81			; where the sprite is, as a line number
HEIGHT	equ 8			; rows in the sprite

	seg code
	org $f000

start
	CLEAN_START
	lda #76
	sta xpos
	lda #100
	sta ypos
	lda #$1e
	sta COLUP0		; sprite colour: bright yellow
	lda #$90
	sta COLUBK		; background colour: dark blue

frame
	; Tell the TV a new picture starts.
	lda #2
	sta VBLANK
	sta VSYNC
	sta WSYNC
	sta WSYNC
	sta WSYNC
	lda #0
	sta VSYNC

	; Start the timer. 43 ticks of 64 cycles is 37 lines' worth.
	lda #43
	sta TIM64T

	; ---- Thinking: read the joystick ----
	; SWCHA holds the joystick. A direction's bit is 0 while it is pushed.
	lda SWCHA
	asl			; the top bit, "right", drops into the carry flag
	bcs notright
	ldx xpos
	cpx #152
	bcs notright
	inc xpos
notright
	asl			; next bit: "left"
	bcs notleft
	ldx xpos
	beq notleft
	dec xpos
notleft
	asl			; next bit: "down". Lower on the screen is a smaller line number.
	bcs notdown
	ldx ypos
	cpx #HEIGHT+2
	bcc notdown
	dec ypos
notdown
	asl			; next bit: "up"
	bcs notup
	ldx ypos
	cpx #191
	bcs notup
	inc ypos
notup

	; ---- Put the sprite at xpos ----
	; Wait for a new line, then count the beam across in steps of 15 pixels.
	; Each trip round the loop takes exactly as long as the beam takes to
	; cross 15 pixels. What is left over becomes a fine nudge of up to 7
	; pixels either way, which HMOVE applies. This routine is the usual way
	; to do it, worked out by programmers on the Stella mailing list.
	lda xpos
	sta WSYNC
	sec
across
	sbc #15
	bcs across
	eor #7
	asl
	asl
	asl
	asl
	sta HMP0		; the fine nudge
	sta RESP0		; the sprite goes where the beam is now
	sta WSYNC
	sta HMOVE		; apply the nudge

	; Wait for the timer to run out, then switch the picture on.
wait
	lda INTIM
	bne wait
	sta WSYNC
	lda #0
	sta VBLANK

	; ---- The picture: 192 lines, counted down in X ----
	ldx #192
line
	sta WSYNC
	txa
	sec
	sbc ypos		; how far this line is above the sprite's bottom row
	cmp #HEIGHT
	bcc inside		; 0 to HEIGHT-1 means the sprite is on this line
	lda #0			; anything else: draw nothing
	beq draw
inside
	tay
	lda shape,y		; the 8 pixels for this row
draw
	sta GRP0
	dex
	bne line

	; ---- Below the picture: 30 lines, timed the same way ----
	lda #2
	sta VBLANK
	lda #36
	sta TIM64T
below
	lda INTIM
	bne below
	sta WSYNC

	jmp frame

; The sprite, bottom row first, because the lines are counted downwards.
shape
	.byte %01100110
	.byte %00100100
	.byte %00111100
	.byte %10111101
	.byte %01111110
	.byte %00011000
	.byte %00111100
	.byte %00011000

	org $fffc
	.word start
	.word start
