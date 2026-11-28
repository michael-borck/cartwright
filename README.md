# Cartwright

Make Atari 2600 games in your browser, without writing code.

**[Try it in your browser](https://michael-borck.github.io/cartwright/app/)**, or see the
[project page](https://michael-borck.github.io/cartwright/).

[![Cartwright: a sprite editor beside a running Atari 2600 game](site/img/app.png)](https://michael-borck.github.io/cartwright/)

Draw two sprites, paint a screen, set some rules, press **Play**, and your game
runs on an emulated 2600 right next to the editor. **Download ROM** gives you a
real 4K cartridge file, the kind that emulators such as
[Stella](https://stella-emu.github.io/) and flash cartridges for the original
console load.

> **Status: early prototype.** Today you can draw two sprites, paint the
> background, place everything on the screen, and build a small game from
> "when ... then ..." rule cards with score, lives and sound. An optional AI
> helper turns a description into a starting game.

## Run it on your own computer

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
| `npm run build:site` | Build the app and assemble the public site (landing page plus app) into `_site/` |

The public site is published by GitHub Actions on every push to `main`
(`.github/workflows/pages.yml`): the landing page comes from `site/`, and the
app is served under `/app/`.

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

## The AI helper

On the **AI helper** tab you describe a game in your own words ("a treasure
hunt in a cave, 25 points a coin") and a model sets up the sprites, screen and
rules. You bring the model:

- **Claude**, with your own Anthropic API key, or
- **anything that speaks the OpenAI chat format**: OpenAI, OpenRouter, or a
  model running on your own computer through Ollama or LM Studio (free and
  private, but slower and rougher).

The model never writes code. It fills in a game description, Cartwright checks
and repairs it (sprites stuck in walls, rules that do not exist), and tells
you what it changed. Your idea goes only to the service you choose, and keys
stay in your browser.

## The Learn tab

Open any Atari 2600 cartridge file (or your own game) to see how it works:

- **Play it** in the built-in emulator.
- **In plain words:** what the program uses, worked out from which parts of the
  console it touches. No AI needed.
- **What it draws:** Cartwright plays the game for about ten seconds, notes
  what it sends to the screen, and shows the sprites and background it found.
  You can copy them into your own game. It finds only what appeared while it
  watched, and it brings pictures, not behaviour.
- **The program:** the cartridge turned back into assembly language, with the
  console's registers named and described. It is a best effort, not the
  original source: code it could not follow is shown as data.
- **Ask an AI model** (optional) for a longer explanation.

Cartwright ships no games and does not check who owns a file you open. Looking
inside a game to learn is generally fine; Atari 2600 games are still under
copyright, so sharing a game that uses someone else's pictures needs their
permission.

## Roadmap

Done so far: sprite and screen editors, solid walls, a second sprite that can
chase or patrol, rule cards (touch, fire button, timers, lives running out),
score, lives, sound effects, meters for cartridge space and game memory, the
AI helper, and the Learn tab.

Next, in order:

1. Desktop app (Tauri), saving projects as files, and an MCP server so your own
   AI assistant can drive Cartwright.
2. More game: shooting, more rule types, several screens, a title screen, music.
3. Let the AI helper test its own games in the emulator before showing them.

Ideas parked for later, with the reasoning behind them, are in
[docs/IDEAS.md](docs/IDEAS.md). The original idea, an assembly code generator
with a cycle checker, is also in [docs/](docs/). It may return as an
"advanced" engine.

## Credits and licence

Cartwright is free software under the [GPL-3.0](LICENSE).

It stands on the shoulders of giants: batari Basic (Fred Quimby and
contributors), the DASM assembler, batari-basic-js (Haroldo O. Pinheiro), the
6502.ts emulator (Christian Speckner), and the people who worked out how to
program this machine and wrote it down. The full list, with licences and a
short history of the 2600 homebrew scene, is in
[ACKNOWLEDGEMENTS.md](ACKNOWLEDGEMENTS.md).

Atari and Atari 2600 are trademarks of Atari Interactive, Inc. Cartwright is
not affiliated with or endorsed by Atari.
