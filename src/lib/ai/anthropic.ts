// Asks Claude for a game design, through the official Anthropic SDK.
//
// The request goes straight from the browser to Anthropic with the person's
// own API key, which is why the SDK's browser check is switched off.
import Anthropic from '@anthropic-ai/sdk';
import { DESIGN_SCHEMA } from '../design';
import { AiError, type AskOptions } from './types';
import { systemPrompt, userMessage, type DesignRequest } from './prompt';

// If one of these models declines a request, Anthropic can re-run it on
// another model server-side instead of returning the refusal.
const SERVER_SIDE_FALLBACK = ['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1'];

export async function askAnthropic(
  apiKey: string,
  model: string,
  request: DesignRequest,
  options: AskOptions = {},
): Promise<unknown> {
  if (!apiKey.trim()) throw new AiError('Add your Anthropic API key in the settings first.');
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
        system: systemPrompt(),
        messages: [{ role: 'user', content: userMessage(request) }],
        output_config: {
          effort: 'medium',
          format: { type: 'json_schema', schema: DESIGN_SCHEMA as unknown as Record<string, unknown> },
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
    throw new AiError('The model declined this request. Try describing the game differently.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AiError('The answer was cut off before it finished. Try a simpler idea.');
  }
  const text = response.content.find((block) => block.type === 'text');
  if (!text || text.type !== 'text') throw new AiError('The model sent back an empty answer. Try again.');
  try {
    return JSON.parse(text.text);
  } catch {
    throw new AiError('The model sent back something that was not a game description. Try again.');
  }
}
