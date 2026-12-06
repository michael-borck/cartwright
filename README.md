# Cartwright

A workshop for making Atari 2600 games, in your browser or as a desktop app.
Draw and set rules without writing any code, write the code yourself, or mix
the two. AI help is there if you want it and out of the way if you do not.

**[Try it in your browser](https://michael-borck.github.io/cartwright/app/)**, or see the
[project page](https://michael-borck.github.io/cartwright/).

[![Cartwright: a sprite editor beside a running Atari 2600 game](site/img/app.png)](https://michael-borck.github.io/cartwright/)

Draw two sprites, paint a screen, set some rules, press **Play**, and your game
runs on an emulated 2600 right next to the editor. **Download ROM** gives you a
real cartridge file, the kind that emulators such as
[Stella](https://stella-emu.github.io/) and flash cartridges for the original
console load. It is a standard 4K cartridge, or an 8K one when your game
outgrows that.

The 2600 is small, and some ideas will not fit. When that happens Cartwright
says what ran out, cartridge space, memory or time, and what to do about it.

Or open the **Code** tab and write batari Basic or assembly language in an
editor that explains the words under your pointer, marks mistakes as you type,
and tells you whether your picture would hold steady on a real TV.

> **Status: early prototype.** Today you can draw two sprites, paint the
> background, and build a small game from "when ... then ..." rule cards with
> score, lives and sound. You can write batari Basic and 4K assembly programs
> and run them. There is no step-by-step debugger yet. The desktop app is
> released for macOS, Windows and Linux, and has been tried on a Mac only.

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
| `npm run typecheck` | Type-check (`npm run check` does the same) |
| `npm run build:site` | Build the app and assemble the public site (landing page plus app) into `_site/` |
| `npm run desktop` | Open the desktop app with live reload (needs [Rust](https://rustup.rs/)) |
| `npm run desktop:build` | Make the desktop app and its installer for the computer you are on |

The public site is published by GitHub Actions on every push to `main`
(`.github/workflows/pages.yml`): the landing page comes from `site/`, and the
app is served under `/app/`.

## How it works

```text
what you draw ──► batari Basic code ──► batari Basic compiler ──► 4K ROM ──► emulator
 (project data)    (src/lib/codegen.ts)   (batari-basic, in a worker)          (6502.ts, in a worker)
```

- **You do not have to write code.** On the Sprites, Screen and Rules tabs
  Cartwright writes [batari Basic](https://en.wikipedia.org/wiki/Batari_Basic)
  for you. Open **See the code Cartwright wrote** to read it, or copy it to
  the Code tab and carry on by hand.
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

## The Music tab

Draw a tune on a grid and hear it on the emulated console's own sound chip.

- **Only notes that exist.** The 2600 can reach 32 pitches per kind of tone,
  and most piano notes fall between them. Each row of the grid is a note the
  console can play to within 20 hundredths of a semitone, and says how far off
  it is. You can switch the out-of-tune ones on if you want them.
- **Two channels**, as on the console, with four sounds: clear, buzzy, bass
  and drums.
- **In your game.** Tick "Play this tune in my game" and it plays behind the
  game. Sound effects share one channel with it and take priority.
- **As code.** One click puts the tune and the program that plays it on the
  Code tab, in batari Basic or assembly, to read or reuse.
- **As a cartridge.** Download ROM saves a 4K cartridge that plays the tune.

The note table is worked out in `src/lib/music.ts` and checked against Eckhard
Stolberg's published frequencies. Tests run each generated player and read
what it sends to the sound chip.

## The Code tab

Write the program yourself, in either of two languages:

- **batari Basic** (`.bas`), the easier one, and the language Cartwright
  writes.
- **Assembly language** (`.asm`) for the DASM assembler, which is how the
  original games were written.

What the editor does for you:

- **Explains words.** Rest the pointer on a register, a processor instruction
  or a batari Basic command and a note says what it does, in plain words.
- **Finds mistakes as you type.** A mistake gets a mark on its line and a
  sentence saying what is wrong. `src/lib/toolchain.ts` maps the assembler's
  complaints back to the line of batari Basic that caused them.
- **Counts the lines in each frame.** After every build the program runs for
  about a second without a window. A TV needs exactly 262 lines per frame;
  the editor says so when yours has more or fewer.
- **Starts you off.** Six short example programs, written for Cartwright, each
  with a list of things to try changing. A test builds every one.
- **Saves and opens files**, so your programs are ordinary `.bas` and `.asm`
  files you can use anywhere.
- **Offers AI, never requires it.** An optional button asks the model you set
  up on the AI helper tab to explain a program or help fix one.

Limits worth knowing: the batari Basic compiler inside is an older build than
the Random Terrain manual describes (it builds about two thirds of the
manual's examples), there is no debugger, and a program is one file.

## The desktop app

The same app in its own window, built with [Tauri](https://tauri.app/). It
adds system Save and Open windows; everything else is identical to the web
version, and it needs no internet connection once installed.

```sh
npm run desktop:build
```

makes the app for the computer you are on.

The desktop app checks for a newer version when it starts, says so in a bar at
the top, and installs it only when you press the button. Its update files are
signed with Cartwright's own key.

The [project page](https://michael-borck.github.io/cartwright/#get) offers the
browser version and a direct download for each platform, and picks out the one
for the visitor's computer. The links are written into the site when it is
built, from the newest release (`scripts/site.mjs` and `site/downloads.js`).

Releases go through the shared pipeline in
[app-hq](https://github.com/michael-borck/app-hq)
(`.github/workflows/release.yml` is a thin caller). Pushing a tag such as
`v0.2.0` tests the app, builds it for macOS, Windows and Linux, signs and
notarizes the macOS builds, publishes a GitHub release, and republishes the
project page so its download buttons point at the new files. Running the
workflow by hand only checks that signing works. Windows and Linux builds are
not signed.

## Project files

**Save project** writes the Sprites, Screen and Rules game to a
`.cartwright.json` file, and **Open project** reads one back. Without them a
project lives only in the browser it was made in.

## Help inside the app

The **Help** tab is the manual. It has a seven-step walkthrough that turns the
starter game into your own, a plain-words account of every tab and rule, the
reasons behind the console's limits, a glossary, a list of common problems,
and links to the guides the 2600 community wrote. A link can open it directly:
[`/app/#help`](https://michael-borck.github.io/cartwright/app/#help).

The words are in `src/lib/help.ts`. The numbers in them come from the code, and
`src/lib/help.test.ts` checks the memory table against the code generator, so
the help cannot quietly go out of date.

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
AI helper, the Learn tab, and the Help tab with its walkthrough.

Also done: the Music tab, the Code tab, project files, a desktop app that
updates itself, and direct downloads on the project page.

Next, in order:

1. Rebuild current batari Basic for the browser, so the Code tab accepts
   everything the manual describes.
2. A debugger for the Code tab: pause, step, and watch memory and variables.
3. An MCP server, so your own AI assistant can drive Cartwright.
4. More game on the visual side: shooting, more rule types, several screens,
   a title screen.
5. A signed installer for Windows.

Ideas parked for later, with the reasoning behind them, are in
[docs/IDEAS.md](docs/IDEAS.md). The original idea, an assembly code generator
with a cycle checker, is also in [docs/](docs/). It may return as an
"advanced" engine.

## Learn more

Cartwright is one way in. The **Help** tab's reading list points to the places
the homebrew scene learned from, each with a line on why it is worth your time.
The short version:

- **Designing the game.** [*Design the Game, Direct the AI*](https://michael-borck.github.io/design-the-game-direct-ai/)
  is a free book by Cartwright's author about making 2600 games with game and
  design theory as the guide. Its genre cards and diagnosis table work for a
  game made in Cartwright, and its approach to directing a model is the one the
  AI helper follows.
- **batari Basic.** [batari Basic Commands](https://www.randomterrain.com/atari-2600-memories-batari-basic-commands.html)
  at Random Terrain is in practice the manual for the language Cartwright
  writes.
- **The machine.** Andrew Davie's [*Atari 2600 Programming for Newbies*](https://www.randomterrain.com/atari-2600-memories-tutorial-andrew-davie-01.html),
  Kirk Israel's [*2600 101*](https://alienbill.com/2600/101/) and the
  [*Stella Programmer's Guide*](https://alienbill.com/2600/101/docs/stella.html).
- **Other tools.** [8bitworkshop](https://8bitworkshop.com/) for a debugger in
  the browser, [Atari Dev Studio](https://github.com/chunkypixel/atari-dev-studio)
  for batari Basic, DASM and Stella on your own computer, and
  [VCS Game Maker](https://haroldo-ok.itch.io/vcs-game-maker) for another
  no-code route.

Everyone whose work Cartwright builds on is in
[ACKNOWLEDGEMENTS.md](ACKNOWLEDGEMENTS.md).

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
