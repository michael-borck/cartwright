 rem Play notes with the fire button.
 rem
 rem Each sound channel has three settings:
 rem   AUDC0  the kind of tone, 0 to 15. 4 is a clean note.
 rem   AUDF0  the pitch, 0 to 31. Lower numbers are higher notes.
 rem   AUDV0  the volume, 0 to 15.
 rem
 rem The console can only reach 32 pitches, so most notes are a little off.
 rem The seven below are the closest it gets to C D E G A B C.
 rem
 rem Things to try:
 rem   - change AUDC0 to 12 for a lower sound, or 8 for noise
 rem   - change the numbers in the list to make your own tune

 dim note = a
 dim playing = b
 dim firedown = c

 note = 0

main
 rem The background colour follows the note, so you can see it change.
 COLUBK = note * 16 + 6

 rem Count the sound down, and switch it off at the end.
 if playing > 0 then playing = playing - 1
 if playing = 0 then AUDV0 = 0

 rem Act once for each press, not on every frame the button is held.
 if !joy0fire then firedown = 0 : goto nopress
 if firedown = 1 then goto nopress
 firedown = 1
 AUDC0 = 4
 AUDF0 = pitches[note]
 AUDV0 = 8
 playing = 15
 note = note + 1
 if note > 6 then note = 0
nopress

 drawscreen
 goto main

 rem The list of pitches. It sits after the loop so that it is never run as code.
 data pitches
 29, 26, 23, 19, 17, 15, 14
end
