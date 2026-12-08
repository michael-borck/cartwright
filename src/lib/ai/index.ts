// The AI helper: turns a person's idea into a checked Cartwright project.
import { designToProject, projectToDesign, type DesignResult } from '../design';
import { generate } from '../codegen';
import type { Project } from '../project';
import { DEFAULT_ANTHROPIC_MODEL } from './models';
import { OPENAI_PRESETS, askOpenAiCompatible } from './openai-compatible';
import { AiError, type AskOptions } from './types';

export { AiError } from './types';

export type Provider = 'anthropic' | 'openai';

/** Kept in this browser only. */
export interface AiSettings {
  provider: Provider;
  anthropicKey: string;
  anthropicModel: string;
  openaiBaseUrl: string;
  openaiKey: string;
  openaiModel: string;
}

export function defaultSettings(): AiSettings {
  return {
    provider: 'anthropic',
    anthropicKey: '',
    anthropicModel: DEFAULT_ANTHROPIC_MODEL,
    openaiBaseUrl: OPENAI_PRESETS[0].baseUrl,
    openaiKey: '',
    openaiModel: '',
  };
}

const SETTINGS_KEY = 'cartwright.ai';

export function loadSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...defaultSettings(), ...(JSON.parse(raw) as Partial<AiSettings>) };
  } catch {
    // No storage, or nothing saved: use the defaults.
  }
  return defaultSettings();
}

export function saveSettings(settings: AiSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Not fatal: the settings just won't be remembered.
  }
}

export function isReady(settings: AiSettings): boolean {
  return settings.provider === 'anthropic'
    ? settings.anthropicKey.trim() !== ''
    : settings.openaiBaseUrl.trim() !== '' && settings.openaiModel.trim() !== '';
}

/** The model the settings will use, as a person would name it. */
export function modelName(settings: AiSettings): string {
  return settings.provider === 'anthropic'
    ? settings.anthropicModel.trim() || 'Claude'
    : settings.openaiModel.trim() || 'a model in the OpenAI chat format';
}

export interface Ask {
  idea: string;
  /** The current project, when the person wants it changed rather than replaced. */
  change?: Project;
}

/** Asks the chosen model, then checks and repairs what comes back. */
export async function designGame(settings: AiSettings, ask: Ask, options: AskOptions = {}): Promise<DesignResult> {
  if (!ask.idea.trim()) throw new AiError('Describe the game you want first.');
  const request = { idea: ask.idea, current: ask.change ? projectToDesign(ask.change) : undefined };

  let raw: unknown;
  if (settings.provider === 'anthropic') {
    // Loaded only when used, so the Anthropic SDK is not part of the first page load.
    const { askAnthropic } = await import('./anthropic');
    raw = await askAnthropic(settings.anthropicKey, settings.anthropicModel.trim() || DEFAULT_ANTHROPIC_MODEL, request, options);
  } else {
    raw = await askOpenAiCompatible(settings.openaiBaseUrl, settings.openaiKey, settings.openaiModel, request, options);
  }

  const result = designToProject(raw);
  // The generator has the last word on whether the game fits on a 2600.
  try {
    generate(result.project);
  } catch (error) {
    throw new AiError(`The model designed a game that does not fit: ${(error as Error).message}`);
  }
  return result;
}
