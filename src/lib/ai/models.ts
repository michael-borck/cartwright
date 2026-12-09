// Model names, kept apart from the Anthropic SDK so the settings screen can
// list them without loading the SDK.
export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-5-5';

/** Models suggested in the settings; any model ID can be typed in. */
export const ANTHROPIC_MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'];

export const ANTHROPIC_URL = 'https://api.anthropic.com';

/** True when the address is Anthropic's own, which allows a few extras other services may refuse. */
export function isAnthropicItself(baseUrl: string): boolean {
  const url = baseUrl.trim();
  return url === '' || /^https:\/\/api\.anthropic\.com\/?$/.test(url);
}

/** A service, the address it gives for one API format, and a note on finding the rest. */
export interface ServicePreset {
  label: string;
  baseUrl: string;
  needsKey: boolean;
  /** Shown under the address when this preset is chosen. */
  note?: string;
}

/**
 * Well-known addresses for the Anthropic format. Checked against each
 * service's own documentation in December 2026; they do change.
 */
export const ANTHROPIC_PRESETS: ServicePreset[] = [
  { label: 'Anthropic (Claude)', baseUrl: ANTHROPIC_URL, needsKey: true, note: 'Get a key from the Anthropic Console. A Claude subscription cannot be used here.' },
  { label: 'Z.ai GLM Coding Plan', baseUrl: 'https://api.z.ai/api/anthropic', needsKey: true, note: 'For a Coding Plan key. Check the plan allows use outside coding tools.' },
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/anthropic', needsKey: true },
  { label: 'Moonshot (Kimi)', baseUrl: 'https://api.moonshot.ai/anthropic', needsKey: true },
];
