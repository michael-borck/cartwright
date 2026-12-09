import { describe, expect, it } from 'vitest';
import { changedLines, checkLines, coach, wordNotes } from './coach';
import { defaultSettings, type AiSettings } from './index';

const local = (level: AiSettings['level'] = 'tutor'): AiSettings => ({ ...defaultSettings(), level, provider: 'openai', openaiModel: 'm' });

function fakeModel(reply: string) {
  const sent: { system: string; user: string }[] = [];
  const fetch = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    sent.push({ system: body.messages[0].content, user: body.messages[1].content });
    return new Response(JSON.stringify({ choices: [{ message: { content: reply } }] }));
  }) as unknown as typeof globalThis.fetch;
  return { fetch, sent };
}

const program = ' COLUBK = $84\nmain\n drawscreen\n goto main\n';

describe('the Code tab tutor', () => {
  it('lists only the changed lines, numbered as they are now', () => {
    expect(changedLines('a\nb\nc', 'a\nB\nc')).toEqual(['- was: b', '+ line 2: B']);
    expect(changedLines('a\nc', 'a\nb\nc')).toEqual(['+ line 2: b']);
    expect(changedLines('same', 'same')).toEqual([]);
  });

  it("uses Cartwright's own notes on the words in the program", () => {
    const notes = wordNotes(program, 'bas');
    expect(notes.some((n) => n.startsWith('COLUBK:'))).toBe(true);
    expect(notes.some((n) => n.startsWith('drawscreen'))).toBe(true);
  });

  it('describes the check in plain words', () => {
    expect(checkLines({ built: false, problems: ['line 3: unknown keyword'] })).toEqual(['It does not build. The compiler said:', '- line 3: unknown keyword']);
    expect(checkLines({ built: true, problems: [], bytesFree: 3000, frames: { shortest: 262, longest: 270, steady: false } })).toContain(
      'Frames were 262 to 270 lines long instead of 262, so the picture would roll or jitter.',
    );
  });

  it('sends the check, the changes and the facts, and tells the model not to write code', async () => {
    const { fetch, sent } = fakeModel('It worked. Press Play: the background should be blue.');
    const answer = await coach(
      local(),
      {
        language: 'bas',
        source: program,
        before: program.replace('$84', '$00'),
        check: { built: true, problems: [], bytesFree: 3500, frames: { shortest: 262, longest: 262, steady: true } },
        turns: [{ who: 'tutor', text: 'Change the background colour on line 1.' }],
      },
      'check',
      '',
      { fetch },
    );
    expect(answer).toContain('It worked');
    const { system, user } = sent[0];
    expect(system).toContain('Never write the code for them');
    expect(system).toContain('Sprite rows are listed bottom row first');
    expect(user).toContain('+ line 1:  COLUBK = $84');
    expect(user).toContain('Every frame measured was exactly 262 lines');
    expect(user).toContain('Tutor: Change the background colour on line 1.');
    expect(user.trim().endsWith('Did it work?')).toBe(true);
  });

  it('sends nothing when the AI is off', async () => {
    const { fetch, sent } = fakeModel('x');
    await expect(coach(local('off'), { language: 'bas', source: program, check: { built: true, problems: [] }, turns: [] }, 'task', '', { fetch })).rejects.toThrow(/turned off/);
    expect(sent).toHaveLength(0);
  });
});
