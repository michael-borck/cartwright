// Turns a Project into batari Basic source code.
//
// This is the only place that knows batari Basic syntax. Everything it emits
// uses the standard kernel, so the display timing is batari Basic's job and is
// always correct; the code here only runs between frames.
import { isEmpty, songToBasicParts, type BasicMusic } from './music';
import { basicHex } from './palette';
import {
  MAX_LIVES,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  SPRITE_WIDTH,
  describeAction,
  describeTrigger,
  type Action,
  type Project,
  type Rule,
  type SoundName,
} from './project';

/** Limits of the standard kernel's coordinate system. */
export const X_MIN = 1;
export const X_MAX = 152;
export const Y_MAX = 88;

/** batari Basic's standard kernel leaves 26 one-byte variables (a-z) for the game. */
export const VARIABLES_TOTAL = 26;

export type Direction = 'left' | 'right' | 'up' | 'down';

/** Where a sprite's top-left corner sits when placed on playfield block (col, row). */
export function positionForCell(col: number, row: number, height: number) {
  return { x: 17 + col * 4, y: row * 8 + height };
}

/** The reverse: which block a sprite's top-left corner is in (may be fractional). */
export function cellForPosition(x: number, y: number, height: number) {
  return { col: (x - 17) / 4, row: (y - height) / 8 };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));

/** Rows with at least one pixel set, keeping the sprite's top-left anchored. */
function trimmedSpriteRows(rows: boolean[][]): boolean[][] {
  let last = rows.length - 1;
  while (last >= 0 && !rows[last].some(Boolean)) last--;
  const kept = rows.slice(0, last + 1);
  return kept.length > 0 ? kept : [Array<boolean>(SPRITE_WIDTH).fill(false)];
}

export function spriteHeight(rows: boolean[][]): number {
  return trimmedSpriteRows(rows).length;
}

/**
 * Would a sprite at (x, y) overlap a playfield block? Mirrors the wall check
 * in the generated code: blocks are 4 pixels wide and 8 units tall.
 */
export function spriteHitsWall(playfield: boolean[][], x: number, y: number, height: number): boolean {
  if (x < 10) return false;
  const colFirst = x > 16 ? Math.floor((x - 17) / 4) : 0;
  if (colFirst > PLAYFIELD_WIDTH - 1) return false;
  const colLast = Math.min(PLAYFIELD_WIDTH - 1, Math.floor((x - 10) / 4));
  const rowFirst = Math.max(0, Math.floor((y - height) / 8));
  const rowLast = Math.min(PLAYFIELD_HEIGHT - 1, Math.floor((y - 1) / 8));
  for (let r = rowFirst; r <= rowLast; r++) {
    for (let c = colFirst; c <= colLast; c++) {
      if (playfield[r]?.[c]) return true;
    }
  }
  return false;
}

/** Sixteen places a sprite can appear without touching a wall, spread over the screen. */
export function spawnPoints(playfield: boolean[][], height: number, fallback: { x: number; y: number }) {
  const free: { x: number; y: number }[] = [];
  for (let y = height; y <= Y_MAX; y += 4) {
    for (let col = 0; col < PLAYFIELD_WIDTH - 1; col++) {
      const x = 17 + col * 4;
      if (!spriteHitsWall(playfield, x, y, height)) free.push({ x, y });
    }
  }
  if (free.length === 0) return Array.from({ length: 16 }, () => fallback);
  // Step through the free places with a stride that has no common factor with
  // the list length, so the sixteen picks land all over the screen.
  let stride = Math.max(1, Math.floor(free.length / 16) | 1);
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  while (gcd(stride, free.length) !== 1) stride++;
  return Array.from({ length: 16 }, (_, i) => free[(i * stride + Math.floor(stride / 2)) % free.length]);
}

/** AUDC (tone type), AUDF (pitch) and length in frames for each sound. */
const SOUNDS: Record<SoundName, { tone: number; pitch: number; frames: number }> = {
  beep: { tone: 4, pitch: 15, frames: 10 },
  coin: { tone: 4, pitch: 7, frames: 24 },
  zap: { tone: 1, pitch: 5, frames: 16 },
  boom: { tone: 8, pitch: 24, frames: 30 },
};

/** Pips beside the score for 0-4 lives, filled from the left. */
const LIFE_BARS = ['%00000000', '%10000000', '%10100000', '%10101000', '%10101010'];

export interface GeneratedCode {
  source: string;
  /** Sprite heights after trimming empty rows from the bottom. */
  spriteHeight: number;
  enemyHeight: number;
  /** How many of batari Basic's 26 game variables the project uses. */
  variablesUsed: number;
  /** Things that will not work as the person probably expects. */
  warnings: string[];
}

export class TooManyVariablesError extends Error {
  constructor() {
    super(`This game needs more than ${VARIABLES_TOTAL} variables. Remove a timer rule to free some.`);
  }
}

export function generate(project: Project): GeneratedCode {
  const { player, enemy } = project;
  const warnings: string[] = [];

  const playerRows = trimmedSpriteRows(player.sprite.rows);
  const playerHeight = playerRows.length;
  const playerSpeed = clamp(player.speed, 1, 4);
  const playerStart = {
    x: clamp(player.startX, X_MIN, X_MAX),
    y: clamp(player.startY, playerHeight, Y_MAX),
  };

  const hasEnemy = enemy.enabled;
  const enemyRows = trimmedSpriteRows(enemy.sprite.rows);
  const enemyHeight = enemyRows.length;
  const enemyStart = {
    x: clamp(enemy.startX, X_MIN, X_MAX),
    y: clamp(enemy.startY, enemyHeight, Y_MAX),
  };
  // Names end up in comments in the generated code, so keep them to plain characters.
  const plain = (text: string) => text.replace(/[^A-Za-z0-9 _-]/g, '').trim();
  const enemyName = plain(enemy.name) || 'the other sprite';
  const enemyMoves = hasEnemy && enemy.behavior !== 'still';
  const enemyStep = enemy.pace === 'fast' ? 2 : 1;

  const startLives = clamp(project.lives, 0, MAX_LIVES);
  const walls = project.solidWalls;

  // ---- Work out which rules can run, and what they need ----
  const rules: Rule[] = [];
  for (const rule of project.rules) {
    if (rule.when.type === 'touch' && !hasEnemy) {
      warnings.push('A rule waits for the player to touch the second sprite, but it is switched off.');
      continue;
    }
    if (rule.when.type === 'no-lives' && startLives === 0) {
      warnings.push('A rule waits for the lives to run out, but lives are set to 0.');
      continue;
    }
    const actions = rule.then.filter((action) => {
      // Losing a life when there are none left would loop forever.
      if (rule.when.type === 'no-lives' && action.type === 'lose-life') return false;
      if (action.type === 'lose-life' && startLives === 0) {
        warnings.push('"Lose a life" was skipped because lives are set to 0.');
        return false;
      }
      if ((action.type === 'enemy-home' || action.type === 'enemy-random') && !hasEnemy) {
        warnings.push('An action moves the second sprite, but it is switched off.');
        return false;
      }
      return true;
    });
    if (actions.length > 0) rules.push({ ...rule, then: actions });
  }

  const allActions = rules.flatMap((r) => r.then);
  const uses = (type: Action['type']) => allActions.some((a) => a.type === type);
  const touchRules = rules.filter((r) => r.when.type === 'touch');
  const fireRules = rules.filter((r) => r.when.type === 'fire');
  const timerRules = rules.filter((r) => r.when.type === 'timer');
  const noLivesRules = rules.filter((r) => r.when.type === 'no-lives');
  const usesScore = uses('score');
  const usesSound = uses('sound');
  const usesGameOver = uses('game-over');
  const usesRandom = uses('enemy-random');
  const showLives = startLives > 0;
  if (showLives && !uses('lose-life')) {
    warnings.push('The game has lives, but no rule ever takes one away.');
  }
  if (showLives && uses('lose-life') && noLivesRules.length === 0) {
    warnings.push('Nothing happens when the lives run out. Add a "no lives left" rule.');
  }

  // ---- Variables: named so the generated code reads like the rule cards ----
  const names: string[] = [];
  const dims: string[] = [];
  const variable = (name: string, what = ''): string => {
    if (names.length >= VARIABLES_TOTAL) throw new TooManyVariablesError();
    const letter = String.fromCharCode(97 + names.length);
    if (what) dims.push(` rem ${what}`);
    dims.push(` dim ${name} = ${letter}`);
    names.push(name);
    return name;
  };
  if (walls) {
    variable('wantx', 'Where a sprite is trying to go, and how tall it is.');
    variable('wanty');
    variable('sprheight');
    variable('blocked', '1 when a wall is in the way.');
    variable('colfirst', 'The playfield blocks being checked.');
    variable('collast');
    variable('rowfirst');
    variable('rowlast');
    variable('scancol');
    variable('scanrow');
  }
  if (enemyMoves) variable('framecount', 'Goes up by one every frame.');
  if (enemyMoves && enemy.behavior !== 'chase') variable('enemydir', '0 = left or up, 1 = right or down.');
  if (touchRules.length) variable('touching', '1 while the two sprites overlap.');
  if (fireRules.length) variable('firedown', '1 while the fire button is held.');
  if (timerRules.length) variable('ticks', 'Frames since the last full second.');
  const timerVars = timerRules.map((_, i) => variable(`timer${i + 1}`, i === 0 ? 'Seconds counted for each timer rule.' : ''));
  if (showLives) variable('livesleft', 'Lives remaining.');
  if (usesSound) variable('soundleft', 'Frames of sound still to play.');
  if (usesGameOver) {
    variable('gameisover', '1 after the game has ended, then a short pause before fire restarts it.');
    variable('overwait');
  }
  // The tune from the Music tab. It shares the first sound channel with the
  // sound effects, which come first.
  let music: BasicMusic | null = null;
  if (project.playSong && project.song) {
    if (isEmpty(project.song)) {
      warnings.push('The game is set to play your tune, but the tune has no notes.');
    } else {
      music = songToBasicParts(project.song, usesSound ? 'soundleft' : undefined);
      music.variables.forEach((name, i) => variable(name, i === 0 ? 'Where the tune has got to, and how loud each channel is.' : ''));
    }
  }

  const lines: string[] = [];
  const say = (line = '') => lines.push(line);
  let labelCount = 0;
  const label = (stem: string) => `${stem}${++labelCount}`;

  // ---- Actions ----
  const emitAction = (action: Action) => {
    say(` rem ${describeAction(action, enemyName)}`);
    switch (action.type) {
      case 'score':
        say(` score = score + ${clamp(action.points, 1, 1000)}`);
        break;
      case 'lose-life':
        say(' if livesleft > 0 then livesleft = livesleft - 1');
        if (noLivesRules.length) say(' if livesleft = 0 then gosub outoflives');
        break;
      case 'player-home':
        say(` player0x = ${playerStart.x} : player0y = ${playerStart.y}`);
        break;
      case 'enemy-home':
        say(` player1x = ${enemyStart.x} : player1y = ${enemyStart.y}`);
        break;
      case 'enemy-random':
        say(' temp1 = rand & 15');
        say(' player1x = spawnx[temp1] : player1y = spawny[temp1]');
        break;
      case 'sound': {
        const s = SOUNDS[action.sound] ?? SOUNDS.beep;
        say(` AUDC0 = ${s.tone} : AUDF0 = ${s.pitch} : soundleft = ${s.frames}`);
        break;
      }
      case 'game-over':
        say(' gameisover = 1 : overwait = 45');
        break;
    }
  };
  const emitRuleBody = (rule: Rule) => {
    say(` rem ---- When ${describeTrigger(rule.when, enemyName)} ----`);
    for (const action of rule.then) emitAction(action);
  };

  // ---- Moving a sprite one step ----
  /** True when the sprite is too close to the screen edge to take the step. */
  const atEdge = (sprite: string, direction: Direction, step: number, height: number) => {
    switch (direction) {
      case 'left':
        return `${sprite}x < ${X_MIN + step}`;
      case 'right':
        return `${sprite}x > ${X_MAX - step}`;
      case 'up':
        return `${sprite}y < ${height + step}`;
      case 'down':
        return `${sprite}y > ${Y_MAX - step}`;
    }
  };
  /** Take the step unless a wall is in the way; `onBlocked` runs if one is. */
  const emitStep = (sprite: 'player0' | 'player1', direction: Direction, step: number, height: number, onBlocked?: string) => {
    const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
    const sign = direction === 'left' || direction === 'up' ? '-' : '+';
    if (!walls) {
      say(` ${sprite}${axis} = ${sprite}${axis} ${sign} ${step}`);
      return;
    }
    say(` wantx = ${sprite}x : wanty = ${sprite}y : sprheight = ${height}`);
    say(` want${axis} = ${sprite}${axis} ${sign} ${step}`);
    say(` gosub wall${direction}`);
    if (onBlocked) say(` if blocked = 1 then ${onBlocked}`);
    say(` if blocked = 0 then ${sprite}${axis} = want${axis}`);
  };

  // ================= The program =================
  say(` rem Generated by Cartwright from "${plain(project.name) || 'a game'}".`);
  say(' rem Changes made here are replaced the next time you press Play.');
  say();
  say(' rem Draw the background without a gap between rows (uses up missile 0).');
  say(' set kernel_options no_blank_lines');
  if (showLives) {
    say(' rem Show bars beside the score; Cartwright uses them for lives.');
    say(' const pfscore = 1');
  }
  say();
  if (dims.length) {
    say(" rem ---- Names for the game's variables ----");
    for (const d of dims) say(d);
    say();
  }
  say(' rem ---- Background picture (the playfield) ----');
  say(' playfield:');
  for (let r = 0; r < PLAYFIELD_HEIGHT; r++) {
    const row = project.playfield[r] ?? [];
    let text = '';
    for (let c = 0; c < PLAYFIELD_WIDTH; c++) text += row[c] ? 'X' : '.';
    say(text);
  }
  say('end');
  say();
  say(' rem ---- A new game starts here ----');
  say('restart');
  say(` player0x = ${playerStart.x} : player0y = ${playerStart.y}`);
  if (hasEnemy) say(` player1x = ${enemyStart.x} : player1y = ${enemyStart.y}`);
  say(' score = 0');
  say(' AUDV0 = 0');
  if (showLives) say(` livesleft = ${startLives} : pfscore2 = 0`);
  const resets = names.filter((n) => !['wantx', 'wanty', 'sprheight', 'blocked', 'colfirst', 'collast', 'rowfirst', 'rowlast', 'scancol', 'scanrow', 'livesleft'].includes(n));
  for (let i = 0; i < resets.length; i += 4) {
    say(' ' + resets.slice(i, i + 4).map((n) => `${n} = 0`).join(' : '));
  }
  if (music) {
    say(' rem Start the tune from the beginning.');
    for (const line of music.start) say(line);
  }
  say();
  say(' rem ---- Main loop: runs once per frame, 60 times a second ----');
  say('main');
  say(` COLUBK = ${basicHex(project.backgroundColor)}`);
  say(` COLUPF = ${basicHex(project.playfieldColor)}`);
  say(` COLUP0 = ${basicHex(player.sprite.color)}`);
  if (hasEnemy) say(` COLUP1 = ${basicHex(enemy.sprite.color)}`);
  // With no score in the game, the digits are drawn in the background colour.
  say(` scorecolor = ${basicHex(usesScore ? project.scoreColor : project.backgroundColor)}`);
  if (showLives) {
    say(` pfscorecolor = ${basicHex(project.scoreColor)}`);
    say(' pfscore1 = lifebars[livesleft]');
  }
  say();
  const emitSprite = (name: string, rows: boolean[][]) => {
    say(` ${name}:`);
    for (const row of [...rows].reverse()) {
      let bits = '';
      for (let c = 0; c < SPRITE_WIDTH; c++) bits += row[c] ? '1' : '0';
      say(` %${bits}`);
    }
    say('end');
  };
  say(' rem The sprites. batari Basic lists rows bottom first.');
  emitSprite('player0', playerRows);
  if (hasEnemy) emitSprite('player1', enemyRows);
  say();
  say(' rem The reset switch on the console starts a new game.');
  say(' if switchreset then goto restart');
  say();
  if (usesSound) {
    say(' rem ---- Sound: fade out whatever is playing ----');
    say(' if soundleft = 0 then goto sounddone');
    say(' soundleft = soundleft - 1');
    say(' AUDV0 = soundleft / 2');
    say('sounddone');
    say();
  }
  if (music) {
    for (const line of music.everyFrame) say(line);
    say();
  }
  if (usesGameOver) {
    say(' rem ---- Game over: freeze until fire is pressed ----');
    say(' if gameisover = 0 then goto playing');
    say(' if overwait > 0 then overwait = overwait - 1 : goto draw');
    say(' if joy0fire then goto restart');
    say(' goto draw');
    say('playing');
    say();
  }
  if (enemyMoves) {
    say(' framecount = framecount + 1');
    say();
  }

  // ---- Player ----
  say(' rem ---- Joystick moves the player ----');
  for (const direction of ['left', 'right', 'up', 'down'] as const) {
    const done = label('joydone');
    say(` if !joy0${direction} then goto ${done}`);
    say(` if ${atEdge('player0', direction, playerSpeed, playerHeight)} then goto ${done}`);
    emitStep('player0', direction, playerSpeed, playerHeight);
    say(done);
  }
  say();

  // ---- Second sprite ----
  if (enemyMoves) {
    say(` rem ---- ${enemyName} moves by itself ----`);
    // slow = every second frame; medium and fast = every frame.
    if (enemy.pace === 'slow') say(' if framecount{0} then goto enemydone');
    const edge = (direction: Direction) => atEdge('player1', direction, enemyStep, enemyHeight);
    const step = (direction: Direction, onBlocked?: string) =>
      emitStep('player1', direction, enemyStep, enemyHeight, onBlocked);
    if (enemy.behavior === 'chase') {
      // One direction per move keeps the wall checks cheap.
      say(` if framecount{${enemy.pace === 'slow' ? 1 : 0}} then goto chasevertical`);
      say(' if player1x = player0x then goto enemydone');
      say(' if player1x > player0x then goto chaseleft');
      say(` if ${edge('right')} then goto enemydone`);
      step('right');
      say(' goto enemydone');
      say('chaseleft');
      say(` if ${edge('left')} then goto enemydone`);
      step('left');
      say(' goto enemydone');
      say('chasevertical');
      say(' if player1y = player0y then goto enemydone');
      say(' if player1y > player0y then goto chaseup');
      say(` if ${edge('down')} then goto enemydone`);
      step('down');
      say(' goto enemydone');
      say('chaseup');
      say(` if ${edge('up')} then goto enemydone`);
      step('up');
    } else {
      const [back, forth]: Direction[] = enemy.behavior === 'patrol-h' ? ['left', 'right'] : ['up', 'down'];
      say(' if enemydir = 1 then goto patrolforth');
      say(` if ${edge(back)} then enemydir = 1 : goto enemydone`);
      if (walls) step(back, 'enemydir = 1');
      else step(back);
      say(' goto enemydone');
      say('patrolforth');
      say(` if ${edge(forth)} then enemydir = 0 : goto enemydone`);
      if (walls) step(forth, 'enemydir = 0');
      else step(forth);
    }
    say('enemydone');
    say();
  }

  // ---- Rules ----
  if (touchRules.length) {
    say(' rem The 2600 itself notices when two sprites overlap.');
    say(' if !collision(player0,player1) then touching = 0 : goto touchdone');
    say(' if touching = 1 then goto touchdone');
    say(' touching = 1');
    for (const rule of touchRules) emitRuleBody(rule);
    say('touchdone');
    say();
  }
  if (fireRules.length) {
    say(' if !joy0fire then firedown = 0 : goto firedone');
    say(' if firedown = 1 then goto firedone');
    say(' firedown = 1');
    for (const rule of fireRules) emitRuleBody(rule);
    say('firedone');
    say();
  }
  if (timerRules.length) {
    say(' rem Count frames into seconds for the timer rules.');
    say(' ticks = ticks + 1');
    say(' if ticks < 60 then goto timersdone');
    say(' ticks = 0');
    timerRules.forEach((rule, i) => {
      const seconds = clamp(rule.when.seconds, 1, 240);
      const done = label('timerdone');
      say(` ${timerVars[i]} = ${timerVars[i]} + 1`);
      say(` if ${timerVars[i]} < ${seconds} then goto ${done}`);
      say(` ${timerVars[i]} = 0`);
      emitRuleBody(rule);
      say(done);
    });
    say('timersdone');
    say();
  }

  say('draw');
  say(' drawscreen');
  say(' goto main');
  say();

  // ---- Subroutines and tables ----
  if (noLivesRules.length && uses('lose-life')) {
    say('outoflives');
    for (const rule of noLivesRules) emitRuleBody(rule);
    say(' return');
    say();
  }
  if (walls) {
    say(' rem ---- Is there a wall where the sprite wants to go? ----');
    say(' rem Each playfield block is 4 pixels wide and 8 units tall. A sprite only');
    say(' rem ever enters one new column or row per step, so only that edge is checked.');
    const narrow: Record<Direction, string> = {
      left: 'collast = colfirst',
      right: 'colfirst = collast',
      up: 'rowlast = rowfirst',
      down: 'rowfirst = rowlast',
    };
    for (const [direction, keep] of Object.entries(narrow)) {
      say(`wall${direction}`);
      say(' gosub wallrange');
      say(' if blocked = 2 then blocked = 0 : return');
      say(` ${keep}`);
      say(' goto wallscan');
    }
    say('wallscan');
    say(' for scanrow = rowfirst to rowlast');
    say(' for scancol = colfirst to collast');
    say(' if pfread(scancol, scanrow) then blocked = 1');
    say(' next');
    say(' next');
    say(' return');
    say();
    say(' rem Which blocks would the sprite cover? blocked = 2 means it is off the playfield.');
    say('wallrange');
    say(' blocked = 2');
    say(' if wantx < 10 then return');
    say(' colfirst = 0');
    say(' if wantx > 16 then colfirst = wantx - 17 : colfirst = colfirst / 4');
    say(` if colfirst > ${PLAYFIELD_WIDTH - 1} then return`);
    say(' collast = wantx - 10 : collast = collast / 4');
    say(` if collast > ${PLAYFIELD_WIDTH - 1} then collast = ${PLAYFIELD_WIDTH - 1}`);
    say(' rowfirst = wanty - sprheight : rowfirst = rowfirst / 8');
    say(' rowlast = wanty - 1 : rowlast = rowlast / 8');
    say(` if rowlast > ${PLAYFIELD_HEIGHT - 1} then rowlast = ${PLAYFIELD_HEIGHT - 1}`);
    say(' blocked = 0');
    say(' return');
    say();
  }
  if (showLives) {
    say(' rem One bar beside the score for each life.');
    say(' data lifebars');
    say(' ' + LIFE_BARS.join(', '));
    say('end');
    say();
  }
  if (music) {
    say(' rem ---- The tune. One number for each step. ----');
    for (const line of music.tables) say(line);
    say();
  }
  if (usesRandom) {
    const points = spawnPoints(project.playfield, enemyHeight, enemyStart);
    say(` rem Sixteen places ${enemyName} can appear without landing in a wall.`);
    say(' data spawnx');
    say(' ' + points.map((p) => p.x).join(', '));
    say('end');
    say(' data spawny');
    say(' ' + points.map((p) => p.y).join(', '));
    say('end');
    say();
  }

  return {
    source: lines.join('\n'),
    spriteHeight: playerHeight,
    enemyHeight,
    variablesUsed: names.length,
    warnings: [...new Set(warnings)],
  };
}
