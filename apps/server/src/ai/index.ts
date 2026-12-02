import { env } from '../config/env.js';
import type { AiProvider } from './AiProvider.js';
import { AnthropicProvider } from './anthropicProvider.js';

/** The configured provider, or null when no API key is set (the app then uses self-rating). */
export const aiProvider: AiProvider | null = env.ANTHROPIC_API_KEY
  ? new AnthropicProvider(env.ANTHROPIC_API_KEY, env.AI_MODEL, env.AI_TIMEOUT_MS)
  : null;

export type { AiProvider } from './AiProvider.js';
