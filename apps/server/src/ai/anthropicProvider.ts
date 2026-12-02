import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { SentenceFeedbackSchema } from '@lexi/shared';
import type {
  AiProvider,
  FeedbackOptions,
  SentenceFeedbackInput,
  SentenceFeedbackResult,
} from './AiProvider.js';
import { SENTENCE_FEEDBACK_SYSTEM_PROMPT, buildSentenceFeedbackPrompt } from './prompts.js';

const MAX_TOKENS = 1000;
/** Don't start a retry with less time than this left in the overall budget. */
const MIN_RETRY_BUDGET_MS = 3000;

interface AttemptFailure {
  code: string;
  retryable: boolean;
}

function classifyError(error: unknown): AttemptFailure {
  // Most specific first: the timeout and connection errors are APIError subclasses.
  if (error instanceof Anthropic.APIConnectionTimeoutError)
    return { code: 'TIMEOUT', retryable: true };
  if (error instanceof Anthropic.APIConnectionError) return { code: 'CONNECTION', retryable: true };
  if (error instanceof Anthropic.RateLimitError) return { code: 'RATE_LIMITED', retryable: true };
  if (error instanceof Anthropic.InternalServerError) return { code: 'API_5XX', retryable: true };
  if (error instanceof Anthropic.APIError)
    return { code: `API_${error.status ?? 'ERROR'}`, retryable: false };
  // Anything else (e.g. the SDK failing to parse the JSON output) is an invalid response.
  return { code: 'INVALID_OUTPUT', retryable: true };
}

/**
 * Sentence feedback via the Claude Messages API with structured outputs.
 * Thinking is disabled and effort is low: this is a short judgement, so the whole
 * `max_tokens` budget goes to the JSON answer. One retry on invalid output or a transient
 * error, within an overall time budget.
 */
export class AnthropicProvider implements AiProvider {
  readonly name = 'anthropic';
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string,
    private readonly timeoutMs: number,
    client?: Anthropic,
  ) {
    // Retries are handled here so each one is counted against the daily limit.
    this.client = client ?? new Anthropic({ apiKey, maxRetries: 0, timeout: timeoutMs });
  }

  async sentenceFeedback(
    input: SentenceFeedbackInput,
    options: FeedbackOptions,
  ): Promise<SentenceFeedbackResult> {
    const deadline = Date.now() + this.timeoutMs;
    const usage = { model: this.model, calls: 0, inputTokens: 0, outputTokens: 0 };
    let lastError = 'UNKNOWN';

    for (let attempt = 1; attempt <= options.maxAttempts; attempt++) {
      const remaining = deadline - Date.now();
      if (attempt > 1 && remaining < MIN_RETRY_BUDGET_MS) break;
      usage.calls += 1;

      try {
        const response = await this.client.messages.parse(
          {
            model: this.model,
            max_tokens: MAX_TOKENS,
            system: SENTENCE_FEEDBACK_SYSTEM_PROMPT,
            messages: [{ role: 'user', content: buildSentenceFeedbackPrompt(input) }],
            thinking: { type: 'disabled' },
            output_config: { effort: 'low', format: zodOutputFormat(SentenceFeedbackSchema) },
          },
          { timeout: remaining },
        );
        usage.inputTokens += response.usage.input_tokens;
        usage.outputTokens += response.usage.output_tokens;

        if (response.stop_reason === 'max_tokens') {
          lastError = 'MAX_TOKENS';
          continue;
        }
        if (response.stop_reason === 'refusal') {
          lastError = 'REFUSAL';
          break;
        }
        const parsed = SentenceFeedbackSchema.safeParse(response.parsed_output);
        if (!parsed.success || !options.isAcceptable(parsed.data)) {
          lastError = 'INVALID_OUTPUT';
          continue;
        }
        return { ok: true, feedback: parsed.data, ...usage };
      } catch (error) {
        const failure = classifyError(error);
        lastError = failure.code;
        if (!failure.retryable) break;
      }
    }
    return { ok: false, errorCode: lastError, ...usage };
  }
}
