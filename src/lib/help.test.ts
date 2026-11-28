// Keeps the Help tab honest: what it says must match what the app does.
import { describe, expect, it } from 'vitest';
import { generate } from './codegen';
import { GUIDE_STEPS, HELP_SECTIONS, MEMORY_BYTES, READING, WORDS } from './help';
import { defaultProject, newId, type Project, type Rule } from './project';

const rule = (when: Rule['when']['type'], ...then: Rule['then'][number]['type'][]): Rule => ({
  id: newId(),
  when: { type: when, seconds: 2 },
  then: then.map((type) => ({ type, points: 10, sound: 'beep' })),
});

/** The starter game with the given changes. */
function game(change: (p: Project) => void): number {
  const project = defaultProject();
  project.rules = [];
  project.solidWalls = false;
  project.lives = 0;
  project.enemy.behavior = 'still';
  change(project);
  return generate(project).variablesUsed;
}

describe('the memory table in Help', () => {
  const M = MEMORY_BYTES;

  it('starts from nothing', () => {
    expect(game(() => {})).toBe(0);
  });

  it('matches what each feature really uses', () => {
    expect(game((p) => (p.solidWalls = true))).toBe(M.solidWalls);
    expect(game((p) => (p.enemy.behavior = 'chase'))).toBe(M.movingSprite);
    expect(game((p) => (p.enemy.behavior = 'patrol-h'))).toBe(M.movingSprite + M.patrolExtra);
    expect(game((p) => p.rules.push(rule('touch', 'score'), rule('touch', 'score')))).toBe(M.touchRules);
    expect(game((p) => p.rules.push(rule('fire', 'score'), rule('fire', 'score')))).toBe(M.fireRules);
    expect(game((p) => p.rules.push(rule('timer', 'score')))).toBe(M.timerRules + M.eachTimerRule);
    expect(game((p) => p.rules.push(rule('timer', 'score'), rule('timer', 'score')))).toBe(
      M.timerRules + 2 * M.eachTimerRule,
    );
    expect(game((p) => (p.lives = 3))).toBe(M.lives);
    expect(game((p) => p.rules.push(rule('fire', 'sound')))).toBe(M.fireRules + M.sound);
    expect(game((p) => p.rules.push(rule('fire', 'game-over')))).toBe(M.fireRules + M.gameOver);
  });

  it('matches what a tune uses', () => {
    // The starter tune has notes in both channels.
    expect(game((p) => (p.playSong = true))).toBe(M.tune + 2 * M.eachTuneChannel);
    expect(
      game((p) => {
        p.playSong = true;
        p.song.channels[1].notes = p.song.channels[1].notes.map(() => null);
      }),
    ).toBe(M.tune + M.eachTuneChannel);
  });
});

describe('the help text', () => {
  it('lists words in alphabetical order, once each', () => {
    const terms = WORDS.map((w) => w.term);
    expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
    expect(new Set(terms).size).toBe(terms.length);
  });

  it('has a walkthrough whose steps all say something', () => {
    expect(GUIDE_STEPS.length).toBeGreaterThan(3);
    for (const step of GUIDE_STEPS) {
      expect(step.title.trim()).not.toBe('');
      expect(step.text.length).toBeGreaterThan(0);
    }
  });

  it('links to secure, distinct pages and names an author for each', () => {
    const items = READING.flatMap((group) => group.items);
    for (const item of items) {
      expect(item.url).toMatch(/^https:\/\//);
      expect(item.by.trim()).not.toBe('');
    }
    expect(new Set(items.map((i) => i.url)).size).toBe(items.length);
  });

  it('has section names a link can use', () => {
    for (const section of HELP_SECTIONS) expect(section.id).toMatch(/^[a-z]+$/);
  });
});
