// What a proposed design would change, as plain lines a person can check
// before accepting it. Used by the AI helper at the Suggest level.
import { usesGoal, type Project, type Sprite } from './project';
import { ruleSentence } from './share';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A sprite's rows without the empty ones at the end, which draw nothing. */
function drawn(rows: boolean[][]): boolean[][] {
  let end = rows.length;
  while (end > 0 && !rows[end - 1].some(Boolean)) end--;
  return rows.slice(0, end);
}

function spriteChanges(who: string, a: Sprite, b: Sprite): string[] {
  const out: string[] = [];
  if (!same(drawn(a.rows), drawn(b.rows))) out.push(`${who} gets a new picture.`);
  if (a.color !== b.color) out.push(`${who} changes colour.`);
  return out;
}

function blocks(rows: boolean[][]): number {
  return rows.reduce((n, row) => n + row.filter(Boolean).length, 0);
}

/** Rule sentences that are in `a` but not in `b`, counting repeats. */
function missing(a: string[], b: string[]): string[] {
  const left = [...b];
  return a.filter((line) => {
    const i = left.indexOf(line);
    if (i < 0) return true;
    left.splice(i, 1);
    return false;
  });
}

export function describeChanges(before: Project, after: Project): string[] {
  const out: string[] = [];
  if (before.name.trim() !== after.name.trim()) out.push(`The game is renamed "${after.name.trim()}".`);

  // ---- The player ----
  out.push(...spriteChanges('Your sprite', before.player.sprite, after.player.sprite));
  if (before.player.speed !== after.player.speed) {
    out.push(`Your sprite ${after.player.speed > before.player.speed ? 'speeds up' : 'slows down'} (speed ${before.player.speed} to ${after.player.speed}).`);
  }
  if (before.player.startX !== after.player.startX || before.player.startY !== after.player.startY) out.push('Your sprite starts somewhere else.');

  // ---- The second sprite ----
  const e0 = before.enemy;
  const e1 = after.enemy;
  const name = e1.name.trim() || 'The second sprite';
  if (e0.enabled && !e1.enabled) out.push(`${e0.name.trim() || 'The second sprite'} is taken out of the game.`);
  else if (!e0.enabled && e1.enabled) out.push(`A second sprite, ${name}, joins the game.`);
  if (e1.enabled) {
    if (e0.enabled && e0.name.trim() !== e1.name.trim()) out.push(`The second sprite is now called ${name}.`);
    if (e0.enabled) out.push(...spriteChanges(name, e0.sprite, e1.sprite));
    const moves = { still: 'stays still', chase: 'chases you', 'patrol-h': 'goes back and forth', 'patrol-v': 'goes up and down' };
    if (e0.behavior !== e1.behavior || !e0.enabled) out.push(`${name} ${moves[e1.behavior]}${e1.behavior === 'still' ? '' : `, at a ${e1.pace} pace`}.`);
    else if (e1.behavior !== 'still' && e0.pace !== e1.pace) out.push(`${name} moves at a ${e1.pace} pace instead of ${e0.pace}.`);
    if (e0.enabled && (e0.startX !== e1.startX || e0.startY !== e1.startY)) out.push(`${name} starts somewhere else.`);
  }

  // ---- The screen ----
  if (!same(before.playfield, after.playfield)) {
    const n0 = blocks(before.playfield);
    const n1 = blocks(after.playfield);
    out.push(
      n1 > n0
        ? `The first screen is redrawn, with more walls (${n0} blocks to ${n1}).`
        : n1 < n0
          ? `The first screen is redrawn, with fewer walls (${n0} blocks to ${n1}).`
          : 'The walls on the first screen are moved around.',
    );
  }
  if (before.playfieldColor !== after.playfieldColor) out.push('The walls change colour.');
  if (before.backgroundColor !== after.backgroundColor) out.push('The background changes colour.');
  if (before.scoreColor !== after.scoreColor) out.push('The score changes colour.');
  if (before.solidWalls !== after.solidWalls) out.push(after.solidWalls ? 'Walls now stop you.' : 'You can now pass through walls.');
  if (usesGoal(after) && (!usesGoal(before) || !same(before.goal, after.goal))) out.push(usesGoal(before) ? 'The goal moves.' : 'A goal appears on the screen.');

  // ---- Lives and rules ----
  if (before.lives !== after.lives) {
    out.push(after.lives === 0 ? 'The game no longer has lives.' : `You start with ${after.lives} ${after.lives === 1 ? 'life' : 'lives'} instead of ${before.lives}.`);
  }
  // Both sets use the new name, so a rename alone does not list every rule.
  const other1 = e1.name.trim() || 'the other sprite';
  const r0 = before.rules.map((r) => ruleSentence(r, other1) || 'A rule that only plays a sound or flashes.');
  const r1 = after.rules.map((r) => ruleSentence(r, other1) || 'A rule that only plays a sound or flashes.');
  for (const line of missing(r0, r1)) out.push(`Rule removed: ${line}`);
  for (const line of missing(r1, r0)) out.push(`Rule added: ${line}`);
  // Sounds and flashes are left out of the sentences, so compare them on their own.
  const extras = (p: Project) => p.rules.map((r) => r.then.filter((a) => a.type === 'sound' || a.type === 'flash').map((a) => (a.type === 'sound' ? a.sound : 'flash')));
  if (!out.some((l) => l.startsWith('Rule')) && !same(extras(before), extras(after))) out.push('The sounds the rules play are changed.');

  return out;
}
