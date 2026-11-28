 rem A sprite you can steer.
 rem
 rem Things to try:
 rem   - change the numbers after COLUBK and COLUP0 for new colours
 rem   - redraw the sprite by changing the 1s and 0s
 rem   - make it faster by taking 2 away from player0x where it now says 1

 rem Where the sprite starts. Across is 1 to 152, down is 8 to 88.
 player0x = 76
 player0y = 50

main
 rem Colours have to be set on every frame.
 rem The first digit is the colour, the second is how bright it is.
 COLUBK = $90
 COLUP0 = $1E

 rem The picture, one row per line. 1 is a pixel, 0 is empty.
 rem batari Basic wants the bottom row first, so it is upside down here.
 player0:
 %01100110
 %00100100
 %00111100
 %10111101
 %01111110
 %00011000
 %00111100
 %00011000
end

 rem The joystick. Each line also stops the sprite at the edge of the screen.
 if joy0left && player0x > 1 then player0x = player0x - 1
 if joy0right && player0x < 152 then player0x = player0x + 1
 if joy0up && player0y > 8 then player0y = player0y - 1
 if joy0down && player0y < 88 then player0y = player0y + 1

 rem Draw one frame, then go round again. This happens 60 times a second.
 drawscreen
 goto main
