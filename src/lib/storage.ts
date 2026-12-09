// Keeps the current project in this browser between visits.
// Storage can be unavailable (private windows, blocked site data), so every
// access is wrapped and the app works without it.
import { X_MAX, yMaxFor } from './codegen';
import {
  ACTION_TYPES,
  MAX_LIVES,
  PLAYFIELD_WIDTH,
  SOUND_NAMES,
  SPRITE_MAX_HEIGHT,
  SPRITE_WIDTH,
  DETAILS,
  GOAL_HEIGHT,
  MAX_SCREENS,
  EDGES,
  SCORE_TARGETS,
  TRIGGER_TYPES,
  geometry,
  titlePictureHeight,
  type Detail,
  defaultProject,
  defaultShare,
  ART_LICENCES,
  CODE_LICENCES,
  type ArtLicence,
  type CodeLicence,
  type Source,
  HERO_KINDS,
  UPLOAD_LIMIT,
  type HeroChoice,
  type HeroKind,
  defaultTitle,
  type ShareInfo,
  type TitleScreen,
  newId,
  type Action,
  type Project,
  type Rule,
} from './project';
import { normalizeSong } from './music';

const KEY = 'cartwright.project.v1';

/** Pads or crops a grid to an exact size so editors always get a full grid. */
function fitRows(rows: unknown, width: number, height: number): boolean[][] {
  const src = Array.isArray(rows) ? rows : [];
  return Array.from({ length: height }, (_, r) => {
    const row = Array.isArray(src[r]) ? src[r] : [];
    return Array.from({ length: width }, (_, c) => row[c] === true);
  });
}

const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

function fitRules(input: unknown): Rule[] | null {
  if (!Array.isArray(input)) return null;
  const rules: Rule[] = [];
  for (const raw of input) {
    const when = (raw as Rule)?.when;
    if (!when || !TRIGGER_TYPES.includes(when.type)) continue;
    const then: Action[] = [];
    for (const a of Array.isArray((raw as Rule).then) ? (raw as Rule).then : []) {
      if (!a || !ACTION_TYPES.includes(a.type)) continue;
      then.push({
        type: a.type,
        points: num(a.points, 10),
        sound: SOUND_NAMES.includes(a.sound) ? a.sound : 'beep',
      });
    }
    rules.push({
      id: typeof (raw as Rule).id === 'string' ? (raw as Rule).id : newId(),
      when: {
        type: when.type,
        seconds: Math.min(60, Math.max(1, Math.round(num(when.seconds, 1)))),
        score: SCORE_TARGETS.includes(when.score) ? when.score : 100,
        edge: EDGES.includes(when.edge) ? when.edge : 'top',
      },
      then,
    });
  }
  return rules;
}

/** A title screen from a file, or the default (switched off) if it has none. */
function fitTitle(input: unknown, detail: Detail): TitleScreen {
  const base = defaultTitle();
  if (!input || typeof input !== 'object') return base;
  const t = input as Partial<TitleScreen>;
  const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
  return {
    enabled: flag(t.enabled, base.enabled),
    picture: fitRows(t.picture, PLAYFIELD_WIDTH, titlePictureHeight(detail)),
    color: num(t.color, base.color),
    backgroundColor: num(t.backgroundColor, base.backgroundColor),
    difficulty: flag(t.difficulty, base.difficulty),
    soundSwitch: flag(t.soundSwitch, base.soundSwitch),
    musicSwitch: flag(t.musicSwitch, base.musicSwitch),
  };
}

/** The Share tab's words from a file, each cut to a sensible length. */
function fitShare(input: unknown): ShareInfo {
  const base = defaultShare();
  if (!input || typeof input !== 'object') return base;
  const s = input as Partial<ShareInfo>;
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  return {
    author: text(s.author, 80),
    tagline: text(s.tagline, 120),
    description: text(s.description, 4000),
    credits: text(s.credits, 2000),
    hero: fitHero(s.hero, base.hero),
    sources: fitSources(s.sources),
    licence: {
      code: CODE_LICENCES.includes(s.licence?.code as CodeLicence) ? (s.licence!.code as CodeLicence) : 'none',
      art: ART_LICENCES.includes(s.licence?.art as ArtLicence) ? (s.licence!.art as ArtLicence) : 'none',
    },
  };
}

function fitSources(input: unknown): Source[] {
  if (!Array.isArray(input)) return [];
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  return input
    .filter((s): s is Partial<Source> => !!s && typeof s === 'object')
    .slice(0, 50)
    .map((s) => ({
      id: text(s.id, 40) || newId(),
      key: text(s.key, 40),
      kind: s.kind === 'cartridge' || s.kind === 'ai' ? s.kind : 'person',
      what: text(s.what, 200),
      from: text(s.from, 300),
      added: text(s.added, 10),
    }));
}

function fitHero(input: unknown, base: HeroChoice): HeroChoice {
  if (!input || typeof input !== 'object') return base;
  const h = input as Partial<HeroChoice>;
  const upload = typeof h.upload === 'string' && h.upload.startsWith('data:image/') && h.upload.length <= UPLOAD_LIMIT ? h.upload : '';
  return {
    kind: HERO_KINDS.includes(h.kind as HeroKind) ? (h.kind as HeroKind) : base.kind,
    moment: Math.min(10, Math.max(0, Math.round(num(h.moment, 0)))),
    kenBurns: h.kenBurns === true,
    upload,
  };
}

/**
 * Makes any loaded (or default) project safe for the editors. Projects saved
 * by the first version (schema 1) had no second sprite or rules; they keep
 * what they had and get the second sprite switched off.
 */
export function normalize(input: Partial<Project> | null | undefined): Project {
  const base = defaultProject();
  const old = input && (input as { schema?: number }).schema === 1;
  const p = { ...base, ...(input ?? {}) } as Project;
  p.player = { ...base.player, ...(p.player ?? {}) };
  p.player.sprite = { ...base.player.sprite, ...(p.player.sprite ?? {}) };
  p.enemy = { ...base.enemy, ...(p.enemy ?? {}) };
  p.enemy.sprite = { ...base.enemy.sprite, ...(p.enemy.sprite ?? {}) };
  p.detail = DETAILS.includes(p.detail) ? p.detail : 'standard';
  p.playfield = fitRows(p.playfield, PLAYFIELD_WIDTH, geometry(p.detail).rows);
  p.moreScreens = (Array.isArray(input?.moreScreens) ? input.moreScreens : [])
    .slice(0, MAX_SCREENS - 1)
    .map((rows: unknown) => fitRows(rows, PLAYFIELD_WIDTH, geometry(p.detail).rows));
  p.player.sprite.rows = fitRows(p.player.sprite.rows, SPRITE_WIDTH, SPRITE_MAX_HEIGHT);
  p.enemy.sprite.rows = fitRows(p.enemy.sprite.rows, SPRITE_WIDTH, SPRITE_MAX_HEIGHT);
  p.rowGaps = p.rowGaps === true;
  p.lives = Math.min(MAX_LIVES, Math.max(0, Math.round(num(p.lives, base.lives))));
  p.rules = fitRules(input?.rules) ?? base.rules;
  // Projects saved before the Music tab have no tune; they get the starter one, switched off.
  p.song = normalizeSong(input?.song);
  p.playSong = input?.playSong === true;
  p.title = fitTitle(input?.title, p.detail);
  p.share = fitShare(input?.share);
  p.goal = {
    x: Math.min(X_MAX, Math.max(1, Math.round(num(input?.goal?.x, base.goal.x)))),
    y: Math.min(yMaxFor(p.detail), Math.max(GOAL_HEIGHT, Math.round(num(input?.goal?.y, base.goal.y)))),
  };
  if (old) {
    p.enemy.enabled = false;
    p.rules = [];
    p.lives = 0;
  }
  p.schema = 2;
  return p;
}

export function loadProject(): Project {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {
    // Fall through to the starter project.
  }
  return normalize(defaultProject());
}

export function saveProject(project: Project): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(project));
  } catch {
    // Not fatal: the project just won't be remembered.
  }
}
