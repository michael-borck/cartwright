 rem Catch the coin: a whole game in about forty lines.
 rem
 rem Steer the yellow sprite onto the coin. Each catch scores a point,
 rem plays a note, and sends the coin somewhere new.
 rem
 rem Things to try:
 rem   - score 10 for each coin
 rem   - make the coin drift by adding 1 to player1x every frame
 rem   - give the player a time limit with a variable that counts down

 dim sound = a

 player0x = 40
 player0y = 50
 player1x = 110
 player1y = 50
 score = 0

main
 COLUBK = $00
 COLUP0 = $1E
 COLUP1 = $2A
 scorecolor = $0E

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

 player1:
 %00111100
 %01111110
 %11100111
 %11011011
 %11011011
 %11100111
 %01111110
 %00111100
end

 if joy0left && player0x > 1 then player0x = player0x - 1
 if joy0right && player0x < 152 then player0x = player0x + 1
 if joy0up && player0y > 8 then player0y = player0y - 1
 if joy0down && player0y < 88 then player0y = player0y + 1

 rem Let the note fade away.
 if sound > 0 then sound = sound - 1
 AUDV0 = sound / 2

 drawscreen

 rem Was the coin caught on the frame just drawn?
 if !collision(player0,player1) then goto main

 score = score + 1
 AUDC0 = 4 : AUDF0 = 14 : sound = 20

 rem rand gives a number from 0 to 255. "& 127" keeps it under 128,
 rem and "& 63" keeps it under 64, so the coin always lands on the screen.
 player1x = (rand & 127) + 10
 player1y = (rand & 63) + 20
 goto main
