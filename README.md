# Cartwright

Make Atari 2600 games in your browser, without writing code.

Draw a player, paint a screen, press **Play**, and your game runs on an emulated
2600 right next to the editor. **Download ROM** gives you a real cartridge file
that works in [Stella](https://stella-emu.github.io/) or on a real console
with a flash cartridge.

> **Status: early prototype.** Today you can draw two sprites, paint the
> background, place everything on the screen, and build a small game from
> "when ... then ..." rule cards with score, lives and sound. An AI helper and
> more kinds of game are on the way (see the roadmap).

## Try it

You need [Node.js](https://nodejs.org/) 20 or later.

```sh
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173). Press
**Play**, click the game screen, and use the arrow keys.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the editor with live reload |
| `npm run build` | Build a static site into `dist/` (works from any web server, or inside Tauri/Electron) |
| `npm test` | Build real games, play them in a headless emulator and check the pixels |
| `npm run check` | Type-check |

## How it works

```text
what you draw ──► batari Basic code ──► batari Basic compiler ──► 4K ROM ──► emulator
 (project data)    (src/lib/codegen.ts)   (batari-basic, in a worker)          (6502.ts, in a worker)
```

- **You never write code.** Cartwright writes [batari Basic](https://en.wikipedia.org/wiki/Batari_Basic)
  for you. Open **See the code Cartwright wrote** to read it.
- **The hard timing is already solved.** On the 2600 the program has to draw
  the picture line by line in step with the TV beam. Cartwright uses batari
  Basic's standard, proven display routine (its "kernel"), so your game logic
  runs in the quiet time between frames and can't break the picture.
- **Everything runs in the browser.** The compiler and emulator run in web
  workers, so there's nothing to install and nothing is sent to a server.
- **Tests play the game.** `src/lib/headless.ts` runs a ROM in the emulator
  without a window and reads the screen. The tests use it to check that sprites
  are the right way up, walls really stop them, rules fire when they should,
  and every frame takes exactly 262 scanlines (so the picture never rolls).

## Roadmap

Done so far: sprite and screen editors, solid walls, a second sprite that can
chase or patrol, rule cards (touch, fire button, timers, lives running out),
score, lives, sound effects, and meters for cartridge space and game memory.

Next, in order:

1. An AI helper inside the app that turns "a maze game where a ghost chases
   you" into a starting project and explains what it made. Bring your own key
   (Anthropic, or any OpenAI-compatible endpoint, which includes local Ollama).
2. Desktop app (Tauri), saving projects as files, and an MCP server so your own
   AI assistant can drive Cartwright.
3. More game: shooting, more rule types, several screens, a title screen, music.

Ideas parked for later, with the reasoning behind them, are in
[docs/IDEAS.md](docs/IDEAS.md). The original idea, an assembly code generator
with a cycle checker, is also in [docs/](docs/). It may return as an
"advanced" engine.

## Credits and licence

Cartwright is free software under the [GPL-3.0](LICENSE).

It stands on the shoulders of:

- [batari Basic](https://github.com/batari-Basic/batari-Basic) by Fred Quimby
  and contributors, packaged for JavaScript as
  [batari-basic-js](https://github.com/haroldo-ok/batari-basic-js) by Haroldo
  O. Pinheiro (GPL-3.0).
- [6502.ts](https://github.com/6502ts/6502.ts) by Christian Speckner, the
  emulator (MIT).
- [8bitworkshop](https://8bitworkshop.com/) by Steven Hugg, whose JavaScript
  builds of batari Basic and DASM batari-basic-js is based on.

Atari and Atari 2600 are trademarks of Atari Interactive, Inc. Cartwright is
not affiliated with or endorsed by Atari.
