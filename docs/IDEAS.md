# Ideas to revisit

Notes on things we discussed and decided to leave for later, with the reasons,
so they can be picked up again without redoing the thinking.

Last updated: 2026-11-28.

## Agreed order of work

1. Rule cards and a second sprite. **Done.**
2. AI helper inside the app, using your own key. **Done.**
3. Desktop app and an MCP server.
4. Revisit the engine only when a specific game idea won't fit.

## The engine: batari Basic for now

Cartwright turns a project into batari Basic, and batari Basic turns that into
a cartridge. Only `src/lib/codegen.ts` knows batari Basic, and the tests check
screen pixels rather than code, so the engine can be swapped later.

Alternatives considered:

- **Write assembly directly** (the original spec in this folder). Any screen
  layout and tighter code, but we would write and debug the display code
  ourselves, which is the hardest part of the 2600.
- **A prebuilt engine plus data tables.** No compiler in the app at all, but
  the engine still has to be written in assembly first, and it is the least
  flexible.

Reasons to revisit: wanting more than two sprites, a different screen layout,
or running out of time per frame.

Steps that stay inside batari Basic and are worth trying first:

- The multisprite kernel (more sprites, with limits on the background).
- The player-colours option (a different colour on each sprite row).
- Missile 1 and the ball are unused and could become a shot and a pickup.
  Missile 0 is taken by the option that removes gaps between background rows.

## The browser build of the compiler

`batari-basic` on npm is batari Basic and the DASM assembler compiled to
JavaScript. It works, but it is an old build that has not been updated since
2024. Known problems:

- Some invalid programs make it quit silently instead of reporting an error.
  This matters little while Cartwright writes all the code.
- Including `6lives.asm` (life icons) together with `no_blank_lines` fails with
  "Label mismatch". Cartwright shows lives as bars beside the score instead.

The fix is to recompile current batari Basic and DASM to WebAssembly with
Emscripten. That replaces one dependency; the app does not need rewriting.
A desktop app could bundle the native compiler instead, but then the web and
desktop versions would behave differently, so one WebAssembly build for both
is the better route.

## Emulators and debugging

- **6502.ts** is what Cartwright uses, for the Play window and for tests. It
  is TypeScript, runs in the browser and in Node, and has debugger internals
  we do not expose yet.
- **Stella** has the best debugger, but it is a C++ desktop program. I found
  no official browser build. Its libretro core has been compiled with
  Emscripten, which gives the emulator without the debugger screens.
- **Gopher2600** is written in Go, runs without a window, and has a scriptable
  debugger. Its repository contains WebAssembly-related files; whether a
  usable browser build exists is unverified.

Ideas:

- An "Open in Stella" button in the desktop app for deep debugging.
- Show the game's variables live beside the Play window, using the symbol map
  the compiler already produces.
- A "time per frame" meter. The headless runner already measures scanlines per
  frame; a frame longer than 262 lines means the logic ran out of time. As a
  rough guide, a loop of 120 simple steps per frame fits and 200 does not.

## AI

The AI should fill in the project data (sprites, screen, rules) and never
write code, so any model's output can be checked before it is used. Cartwright
can then build the result and look at the screen with the headless emulator.

- **Bring your own key:** Anthropic's API can be called straight from the
  browser; one OpenAI-compatible connector covers OpenAI, Ollama, LM Studio
  and OpenRouter. A hosted copy of Cartwright needs Ollama's allowed-origins
  setting changed.
- **Claude subscriptions** cannot be used inside a third-party app.
- **ACP (Agent Client Protocol)** lets editors host agents such as Claude
  Code. It does not help here.
- **MCP (Model Context Protocol)** is the route that works with an assistant
  you already have: Cartwright offers tools such as "set sprite", "add rule"
  and "build and screenshot", and your own assistant drives it. It needs a
  small local program, so it belongs with the desktop app.

Found while building it:

- Tested for real against a local Ollama model (gemma4): it made a working
  coin-collecting game in about two minutes. That model refused
  schema-checked output, so the connection steps down to plainer modes.
- The Anthropic connection is tested against a stand-in server only; it has
  not yet been run with a real key.
- Next step for quality: build the model's game, play a few seconds in the
  headless emulator, and send problems back to the model before showing it.

## Desktop app

Wrap the web app in Tauri (smaller downloads than Electron). Adds saving and
opening project files, and a home for the MCP server.

## More game

- Shooting (fire launches a missile).
- More rule triggers: score reaches a number, a sprite reaches a place, a
  sprite touches a wall.
- More actions: speed up, change colour, switch screen.
- Several screens (rooms) and a title screen.
- Music, probably by importing TIATracker songs.
- Sprite animation frames.
- PAL television support.
- Touch controls, so games can be played on a phone.

## Learn tab

**Done:** open a ROM, play it, see a plain-words summary, borrow the sprites
and background it draws, read labelled assembly, and optionally ask an AI
model to explain it.

How it works, for whoever picks it up next:

- "What it draws" hooks the emulator's video chip and samples the registers
  at fixed points on every TV line. The beam position is re-read before every
  sample, because most programs reset the chip's line counter while starting
  up (finding that took a while).
- The disassembler follows the program from the reset vector. Code reached
  only through jump tables shows as data.

Ideas not done:

- Follow the program while it runs, to find code the static trace misses.
- Open `.asm` and `.bas` files in a code mode (the assembler and batari Basic
  are already inside). 8bitworkshop already does this well.
- **Modding an existing ROM** (changing a sprite inside someone else's game
  and saving the result). Left out on purpose: unlike everything else here,
  all it can produce is a changed copy of someone else's game. Borrowing a
  sprite into your own game is the supported route.

## Copyright position

- Cartwright ships no ROMs, links to none, and does not check ownership of
  files a person opens. It cannot, and a tick-box would not change the law.
- It says so once, plainly, on the Learn tab.
- No Atari 2600 game is old enough for its copyright to have expired.
- Not legal advice.

## VCS Game Maker

The closest existing tool. Its original code is MIT, but work since October
2026 is under the PolyForm Shield licence, which forbids building a competing
product from it. Cartwright shares no code with it. Contacting its current
developer about collaborating is still an option.
