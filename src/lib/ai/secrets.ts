// Where the AI keys are kept, and nowhere else.
//
// In the desktop app they go in the computer's own keychain (Keychain on a
// Mac, Credential Manager on Windows, the secret service on Linux), which
// other programs and web pages cannot read without asking.
//
// In a browser there is no keychain a page can use. What a page saves can be
// read by any page on the same address (Cartwright has its own,
// cartwright.retroverse.studio), by browser extensions and by anyone at the
// computer, so by default a key is kept only in this tab and forgotten when
// it closes. "Remember on this
// computer" keeps it in the browser's storage, which the person chooses
// knowing that.
import { inDesktopApp } from '../files';

export type KeyName = 'anthropic' | 'openai';
export const KEY_NAMES: KeyName[] = ['anthropic', 'openai'];

/** Where the keys are kept, in words for the settings form. */
export type KeyPlace = 'keychain' | 'tab' | 'browser';

const REMEMBER = 'cartwright.ai.remember';
const slot = (name: KeyName) => `cartwright.ai.key.${name}`;

/** The keys, held in memory once read so the rest of the app can ask for them at once. */
const keys: Record<KeyName, string> = { anthropic: '', openai: '' };
let remember = false;

export function getKey(name: KeyName): string {
  return keys[name];
}

export function remembering(): boolean {
  return remember;
}

export function keyPlace(): KeyPlace {
  if (inDesktopApp()) return 'keychain';
  return remember ? 'browser' : 'tab';
}

async function invoke<T>(command: string, args: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}

function storage(): { local: Storage | null; session: Storage | null } {
  try {
    return { local: localStorage, session: sessionStorage };
  } catch {
    return { local: null, session: null };
  }
}

/**
 * Reads the keys once, at start-up. Keys an older Cartwright saved inside the
 * settings are moved to their new place, so nothing has to be typed again.
 */
export async function loadKeys(older: Partial<Record<KeyName, string>> = {}): Promise<void> {
  const { local, session } = storage();
  if (inDesktopApp()) {
    for (const name of KEY_NAMES) {
      try {
        keys[name] = (await invoke<string | null>('secret_get', { name })) ?? '';
      } catch {
        keys[name] = '';
      }
      if (!keys[name] && older[name]) await setKey(name, older[name]!);
    }
    return;
  }
  remember = local?.getItem(REMEMBER) === '1';
  for (const name of KEY_NAMES) {
    keys[name] = (remember ? local?.getItem(slot(name)) : session?.getItem(slot(name))) ?? '';
    if (!keys[name] && older[name]) {
      // An older version kept the key in the browser's storage already, so
      // carry on remembering it until the person says otherwise.
      remember = true;
      local?.setItem(REMEMBER, '1');
      await setKey(name, older[name]!);
    }
  }
}

/** Keeps a key, or forgets it when `value` is empty. */
export async function setKey(name: KeyName, value: string): Promise<void> {
  const trimmed = value.trim();
  keys[name] = trimmed;
  if (inDesktopApp()) {
    await invoke(trimmed ? 'secret_set' : 'secret_delete', trimmed ? { name, value: trimmed } : { name });
    return;
  }
  const { local, session } = storage();
  const where = remember ? local : session;
  if (trimmed) where?.setItem(slot(name), trimmed);
  else where?.removeItem(slot(name));
}

/** Browser only: keep the keys after the tab closes, or move them back to this tab only. */
export function setRemember(on: boolean): void {
  if (inDesktopApp()) return;
  const { local, session } = storage();
  remember = on;
  if (on) local?.setItem(REMEMBER, '1');
  else local?.removeItem(REMEMBER);
  for (const name of KEY_NAMES) {
    const value = keys[name];
    local?.removeItem(slot(name));
    session?.removeItem(slot(name));
    if (value) (on ? local : session)?.setItem(slot(name), value);
  }
}

/** Removes every key from wherever it is kept. */
export async function forgetKeys(): Promise<void> {
  for (const name of KEY_NAMES) await setKey(name, '');
  const { local, session } = storage();
  for (const name of KEY_NAMES) {
    local?.removeItem(slot(name));
    session?.removeItem(slot(name));
  }
}
