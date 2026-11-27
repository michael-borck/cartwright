// Keeps the current project in this browser between visits.
// Storage can be unavailable (private windows, blocked site data), so every
// access is wrapped and the app works without it.
import {
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  SPRITE_MAX_HEIGHT,
  SPRITE_WIDTH,
  defaultProject,
  type Project,
} from './project';

const KEY = 'cartwright.project.v1';

/** Pads or crops a grid to an exact size so editors always get a full grid. */
function fitRows(rows: unknown, width: number, height: number): boolean[][] {
  const src = Array.isArray(rows) ? rows : [];
  return Array.from({ length: height }, (_, r) => {
    const row = Array.isArray(src[r]) ? src[r] : [];
    return Array.from({ length: width }, (_, c) => row[c] === true);
  });
}

/** Makes any loaded (or default) project safe for the editors. */
export function normalize(input: Partial<Project> | null | undefined): Project {
  const base = defaultProject();
  const p = { ...base, ...(input ?? {}) } as Project;
  p.player = { ...base.player, ...(p.player ?? {}) };
  p.player.sprite = { ...base.player.sprite, ...(p.player.sprite ?? {}) };
  p.playfield = fitRows(p.playfield, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  p.player.sprite.rows = fitRows(p.player.sprite.rows, SPRITE_WIDTH, SPRITE_MAX_HEIGHT);
  p.schema = 1;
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
