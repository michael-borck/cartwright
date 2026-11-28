// Talks to Claude through the official Anthropic SDK.
//
// Requests go straight from the browser to Anthropic with the person's own
// API key, which is why the SDK's browser check is switched off.
import Anthropic from '@anthropic-ai/sdk';
import { DESIGN_SCHEMA } from '../design';
import { AiError, type AskOptions } from './types';
import { systemPrompt, userMessage, type DesignRequest } from './prompt';

// If one of these models declines a request, Anthropic can re-run it on
// another model server-side instead of returning the refusal.
const SERVER_SIDE_FALLBACK = ['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1'];

/** One question, one answer. With a schema, the answer is JSON that matches it. */
async function ask(
  apiKey: string,
  model: string,
  system: string,
  user: string,
  schema: Record<string, unknown> | null,
  options: AskOptions,
): Promise<string> {
  if (!apiKey.trim()) throw new AiError('Add your Anthropic API key in the AI helper settings first.');
  const client = new Anthropic({
    apiKey: apiKey.trim(),
    dangerouslyAllowBrowser: true,
    fetch: options.fetch,
  });
  const fallback = SERVER_SIDE_FALLBACK.includes(model);

  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await client.beta.messages.create(
      {
        model,
        max_tokens: 16000,
        system,
        messages: [{ role: 'user', content: user }],
        output_config: {
          effort: 'medium',
          ...(schema ? { format: { type: 'json_schema' as const, schema } } : {}),
        },
        ...(fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      },
      { signal: options.signal },
    );
  } catch (error) {
    if (error instanceof Anthropic.APIUserAbortError) throw new AiError('Cancelled.');
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AiError('Anthropic did not accept the API key. Check it in the settings.');
    }
    if (error instanceof Anthropic.PermissionDeniedError) {
      throw new AiError(`This API key is not allowed to use ${model}.`);
    }
    if (error instanceof Anthropic.NotFoundError) {
      throw new AiError(`Anthropic has no model called "${model}". Check the model name in the settings.`);
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AiError('Anthropic is rate-limiting this key. Wait a minute and try again.');
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new AiError('Could not reach Anthropic. Check your internet connection.');
    }
    if (error instanceof Anthropic.APIError) {
      throw new AiError(`Anthropic returned an error (${error.status ?? 'unknown'}): ${error.message}`);
    }
    throw error;
  }

  if (response.stop_reason === 'refusal') {
    throw new AiError('The model declined this request.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AiError('The answer was cut off before it finished.');
  }
  const text = response.content.find((block) => block.type === 'text');
  if (!text || text.type !== 'text' || !text.text.trim()) throw new AiError('The model sent back an empty answer. Try again.');
  return text.text;
}

/** A game design, as JSON matching the design schema. */
export async function askAnthropic(apiKey: string, model: string, request: DesignRequest, options: AskOptions = {}): Promise<unknown> {
  const text = await ask(apiKey, model, systemPrompt(), userMessage(request), DESIGN_SCHEMA as unknown as Record<string, unknown>, options);
  try {
    return JSON.parse(text);
  } catch {
    throw new AiError('The model sent back something that was not a game description. Try again.');
  }
}

/** A plain-text answer. */
export function askAnthropicText(apiKey: string, model: string, system: string, user: string, options: AskOptions = {}): Promise<string> {
  return ask(apiKey, model, system, user, null, options);
}
