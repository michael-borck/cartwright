/** An error whose message is written for the person using Cartwright. */
export class AiError extends Error {}

export interface AskOptions {
  /** Lets the person cancel a request that is taking too long. */
  signal?: AbortSignal;
  /** Replaces the network in tests. */
  fetch?: typeof fetch;
}
