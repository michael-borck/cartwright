// The newer rule cards, played in a real cartridge: the score reaching a
// number, bumping into a wall, reaching an edge, gaining a life and a flash.
import { describe, expect, it } from 'vitest';
import { generate } from './codegen';
import { compile } from './compile-core';
import { findColor, startHeadless, NTSC_SCANLINES, type HeadlessGame } from './headless';
import { designToProject, projectToDesign } from './design';
import { pixelValue } from './palette';
import {
  defaultProject,
  emptyRows,
  geometry,
  newAction,
  PLAYFIELD_WIDTH,
  type Action,
  type ActionType,
  type Edge,
  type Project,
  type Rule,
  type TriggerType,
} from './project';

async function play(project: Project): Promise<HeadlessGame> {
  const result = compile(generate(project).source);
  if (!result.ok) throw new Error(`${result.message}\n${result.errors.join('\n')}`);
  return startHeadless(result.rom);
}

const act = (type: ActionType, extra: Partial<Action> = {}): Action => ({ ...newAction(type), ...extra });
const rule = (type: TriggerType, then: Action[], when: Partial<Rule['when']> = {}): Rule => ({
  id: `${type}-${Math.random()}`,
  when: { type, seconds: 1, score: 100, edge: 'top', ...when },
  then,
});

/** An open room with just the player, and the score drawn in a colour of its own. */
function room(): Project {
  const p = defaultProject();
  p.enemy.enabled = false;
  p.rules = [];
  p.lives = 0;
  p.scoreColor = 0x46;
  p.playfield = emptyRows(PLAYFIELD_WIDTH, geometry('standard').rows);
  p.solidWalls = false;
  p.player.startX = 60;
  p.player.startY = 50;
  return p;
}

/** How many sounds the rules have started: each one sets the tone register. */
const soundsStarted = (game: HeadlessGame) => game.sound.filter((w) => w.register === 'AUDC0').length;

const keptTime = (game: HeadlessGame) => expect([game.shortestFrame(), game.longestFrame()]).toEqual([NTSC_SCANLINES, NTSC_SCANLINES]);

describe('when the score reaches a number', () => {
  it('runs once, when it gets there', async () => {
    const p = room();
    p.rules = [rule('timer', [act('score', { points: 10 })]), rule('score', [act('sound', { sound: 'zap' })], { score: 30 })];
    const game = await play(p);
    const start = soundsStarted(game.runFrames(1) && game);
    // 10 a second: 30 after three seconds.
    game.runFrames(150);
    expect(soundsStarted(game) - start).toBe(0);
    game.runFrames(60);
    expect(soundsStarted(game) - start).toBe(1);
    game.runFrames(300);
    expect(soundsStarted(game) - start).toBe(1);
    keptTime(game);
  });

  it('compares all six digits', () => {
    const p = room();
    p.rules = [rule('timer', [act('score', { points: 100 })]), rule('score', [act('flash')], { score: 2500 })];
    const source = generate(p).source;
    expect(source).toContain('if scorehigh > $00');
    expect(source).toContain('if scoremiddle > $25');
    expect(source).toContain('if scorelow < $00');
  });

  it('is left out, with a warning, when nothing scores', () => {
    const p = room();
    p.rules = [rule('score', [act('flash')], { score: 30 })];
    expect(generate(p).warnings.join(' ')).toMatch(/no rule adds to the score/);
  });
});

describe('when the player bumps into a wall', () => {
  it('runs once for each bump, not while pushing', async () => {
    const p = room();
    p.solidWalls = true;
    // A wall a few blocks to the right of the player.
    p.playfield.forEach((row) => (row[20] = true));
    p.rules = [rule('wall', [act('sound', { sound: 'boom' })])];
    const game = await play(p);
    const start = soundsStarted(game.runFrames(1) && game);
    game.hold('right');
    game.runFrames(120);
    expect(soundsStarted(game) - start).toBe(1);
    game.releaseAll();
    game.hold('left');
    game.runFrames(10);
    game.releaseAll();
    game.hold('right');
    game.runFrames(40);
    expect(soundsStarted(game) - start).toBe(2);
    keptTime(game);
  });

  it('needs solid walls', () => {
    const p = room();
    p.rules = [rule('wall', [act('flash')])];
    expect(generate(p).warnings.join(' ')).toMatch(/walls are not solid/);
  });
});

describe('when the player reaches an edge', () => {
  for (const [edge, stick] of [['top', 'up'], ['left', 'left']] as [Edge, 'up' | 'left'][]) {
    it(`runs each time the player gets to the ${edge}`, async () => {
      const p = room();
      p.rules = [rule('edge', [act('sound', { sound: 'coin' }), act('player-home')], { edge })];
      const game = await play(p);
      game.hold(stick);
      // Sent home each time, so holding the stick crosses again and again.
      game.runFrames(400);
      expect(soundsStarted(game)).toBeGreaterThanOrEqual(2);
      keptTime(game);
    });
  }
});

describe('new steps', () => {
  it('gain a life adds a bar beside the score', async () => {
    const p = room();
    p.lives = 1;
    p.rules = [rule('fire', [act('gain-life')]), rule('no-lives', [act('game-over')]), rule('timer', [act('lose-life')], { seconds: 60 })];
    const game = await play(p);
    const bars = (g: HeadlessGame) => findColor(g.runFrames(1), pixelValue(p.scoreColor));
    const before = bars(game)!;
    game.hold('fire');
    game.runFrames(4);
    game.releaseAll();
    const after = bars(game)!;
    expect(after.count).toBeGreaterThan(before.count);
    keptTime(game);
  });

  it('flash turns the background white for a moment', async () => {
    const p = room();
    p.backgroundColor = 0x00;
    p.rules = [rule('fire', [act('flash')])];
    const game = await play(p);
    const white = pixelValue(0x0e);
    const wide = (g: HeadlessGame) => (findColor(g.runFrames(1), white)?.count ?? 0) > 10_000;
    expect(wide(game)).toBe(false);
    game.hold('fire');
    // Measured: the press is read, the step runs, and the third picture is white.
    game.runFrames(2);
    expect(wide(game)).toBe(true);
    game.releaseAll();
    game.runFrames(10);
    expect(wide(game)).toBe(false);
  });
});

describe('the AI helper', () => {
  it('can use the new rules, and odd numbers are moved to the nearest choice', () => {
    const p = room();
    const d = projectToDesign(p);
    d.rules = [
      { when: 'score', everySeconds: 1, scoreReaches: 120, edge: 'top', then: [{ do: 'flash', points: 10, sound: 'beep' }] },
      { when: 'edge', everySeconds: 1, scoreReaches: 100, edge: 'left', then: [{ do: 'player-home', points: 10, sound: 'beep' }] },
    ];
    const { project } = designToProject(d);
    expect(project.rules[0].when).toMatchObject({ type: 'score', score: 100 });
    expect(project.rules[1].when).toMatchObject({ type: 'edge', edge: 'left' });
  });
});
