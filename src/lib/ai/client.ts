import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * Claude is only called from the server. The API key never reaches the browser.
 *
 * Models (change with environment variables, no code change needed):
 *   AI_MODEL_DRAFT  - writes documents and the company understanding
 *   AI_MODEL_LIGHT  - translation, short rewrites, small edits, Q&A
 */
export const MODEL_DRAFT = process.env.AI_MODEL_DRAFT ?? "claude-sonnet-5-5";
export const MODEL_LIGHT = process.env.AI_MODEL_LIGHT ?? "claude-haiku-5-5";

let _client: Anthropic | null = null;
export function anthropic(): Anthropic {
  if (!_client) _client = new Anthropic(); // reads ANTHROPIC_API_KEY
  return _client;
}

/**
 * Server-side refusal fallback is available for the 5.x Opus/Sonnet/Fable models.
 * Haiku has no server-side fallback, so we leave it off there.
 */
export function fallbackFor(model: string): { betas: string[]; fallbacks?: "default" } {
  if (/^claude-(sonnet-5-5|opus-5-5|opus-5|fable-5)/.test(model)) {
    return { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };
  }
  return { betas: [] };
}

export interface UsageRecord {
  task: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

export function usageOf(task: string, model: string, usage: Anthropic.Beta.BetaUsage): UsageRecord {
  return {
    task,
    model,
    input_tokens: usage.input_tokens ?? 0,
    output_tokens: usage.output_tokens ?? 0,
    cache_read_tokens: usage.cache_read_input_tokens ?? 0,
    cache_write_tokens: usage.cache_creation_input_tokens ?? 0,
  };
}

export class AiRefusalError extends Error {}
