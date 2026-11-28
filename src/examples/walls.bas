 rem Walls that stop you.
 rem
 rem The console itself notices when a sprite overlaps the background.
 rem This program remembers where the sprite was, moves it, draws the frame,
 rem and puts it back if the move ended inside a wall.
 rem
 rem Things to try:
 rem   - redraw the maze: X is a wall block, a dot is empty
 rem   - take out the two lines after "drawscreen" and walk through walls

 rem Give two of the 26 variables better names.
 dim oldx = a
 dim oldy = b

 rem The background: 32 blocks across, 11 rows down.
 playfield:
 XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
 X..............X...............X
 X..............X...............X
 X.....XXXXX....X.....XXXXX.....X
 X..............................X
 X..............................X
 X.....XXXXX....X.....XXXXX.....X
 X..............X...............X
 X..............X...............X
 X..............X...............X
 XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
end

 player0x = 40
 player0y = 44

main
 COLUBK = $00
 COLUPF = $84
 COLUP0 = $1E

 player0:
 %00111100
 %01111110
 %11111111
 %11111111
 %11011011
 %11111111
 %01111110
 %00111100
end

 rem Remember where the sprite is before moving it.
 oldx = player0x
 oldy = player0y

 if joy0left then player0x = player0x - 1
 if joy0right then player0x = player0x + 1
 if joy0up then player0y = player0y - 1
 if joy0down then player0y = player0y + 1

 drawscreen

 rem Drawing the frame is what sets the "touching" flag, so test it now.
 if collision(player0,playfield) then player0x = oldx : player0y = oldy

 goto main
