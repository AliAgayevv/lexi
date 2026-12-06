import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import {
  MnemonicModelSchema,
  ReadingModelSchema,
  isWellFormedReading,
  normalizeTerm,
  SentenceFeedbackSchema,
  WordSuggestionsModelSchema,
} from '@lexi/shared';
import type { z } from 'zod';
import type {
  AiCallRecord,
  AiProvider,
  AiUsage,
  FeedbackOptions,
  MnemonicInput,
  MnemonicResult,
  ReadingInput,
  ReadingResult,
  SentenceFeedbackInput,
  SentenceFeedbackResult,
  SuggestInput,
  SuggestResult,
} from './AiProvider.js';
import {
  MNEMONIC_SYSTEM_PROMPT,
  READING_SYSTEM_PROMPT,
  buildReadingPrompt,
  SENTENCE_FEEDBACK_SYSTEM_PROMPT,
  buildMnemonicPrompt,
  buildSentenceFeedbackPrompt,
  buildWordSuggestPrompt,
  wordSuggestSystemPrompt,
} from './prompts.js';

const SENTENCE_MAX_TOKENS = 1000;
const MNEMONIC_MAX_TOKENS = 400;
const READING_MAX_TOKENS = 1200;
/** Word suggestions: a base plus a budget per term. */
export const suggestMaxTokens = (terms: number) => 400 + 350 * terms;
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

interface StructuredRequest<T> {
  system: string;
  prompt: string;
  maxTokens: number;
  /** Sent as the structured-output format; also re-validates the parsed output. */
  schema: z.ZodType<T>;
  maxAttempts: number;
  /** Semantic check on the parsed output; a failure counts as invalid output (retried). */
  accept: (value: T) => boolean;
}

type StructuredResult<T> = ({ ok: true; value: T } | { ok: false; errorCode: string }) & AiUsage;

/**
 * Claude via the Messages API with structured outputs. Thinking is disabled and effort is
 * low: these are short, well-specified answers, so the whole `max_tokens` budget goes to
 * the JSON. One retry on invalid output or a transient error, within an overall time
 * budget. Every API call is reported in `callLog` so it can be stored and counted.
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
    const result = await this.structured({
      system: SENTENCE_FEEDBACK_SYSTEM_PROMPT,
      prompt: buildSentenceFeedbackPrompt(input),
      maxTokens: SENTENCE_MAX_TOKENS,
      schema: SentenceFeedbackSchema,
      maxAttempts: options.maxAttempts,
      accept: options.isAcceptable,
    });
    if (!result.ok) return result;
    const { value, ...usage } = result;
    return { ...usage, feedback: value };
  }

  async suggestWordFields(
    input: SuggestInput,
    options: { maxAttempts: number },
  ): Promise<SuggestResult> {
    const expected = input.terms.map((t) => normalizeTerm(t.term));
    const result = await this.structured({
      system: wordSuggestSystemPrompt(input.nativeLanguage),
      prompt: buildWordSuggestPrompt(input),
      maxTokens: suggestMaxTokens(input.terms.length),
      schema: WordSuggestionsModelSchema,
      maxAttempts: options.maxAttempts,
      // One card per term, in order. Soft fields (confusables, lengths) are cleaned later.
      accept: (v) =>
        v.suggestions.length === expected.length &&
        v.suggestions.every((s, i) => normalizeTerm(s.term) === expected[i]),
    });
    if (!result.ok) return result;
    const { value, ...usage } = result;
    return { ...usage, suggestions: value.suggestions };
  }

  async mnemonicHints(
    input: MnemonicInput,
    options: { maxAttempts: number },
  ): Promise<MnemonicResult> {
    const result = await this.structured({
      system: MNEMONIC_SYSTEM_PROMPT,
      prompt: buildMnemonicPrompt(input),
      maxTokens: MNEMONIC_MAX_TOKENS,
      schema: MnemonicModelSchema,
      maxAttempts: options.maxAttempts,
      accept: () => true,
    });
    if (!result.ok) return result;
    const { value, ...usage } = result;
    return { ...usage, mnemonic: value };
  }

  async readingPassage(
    input: ReadingInput,
    options: { maxAttempts: number },
  ): Promise<ReadingResult> {
    const result = await this.structured({
      system: READING_SYSTEM_PROMPT,
      prompt: buildReadingPrompt(input),
      maxTokens: READING_MAX_TOKENS,
      schema: ReadingModelSchema,
      maxAttempts: options.maxAttempts,
      accept: isWellFormedReading,
    });
    if (!result.ok) return result;
    const { value, ...usage } = result;
    return { ...usage, reading: value };
  }

  private async structured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>> {
    const deadline = Date.now() + this.timeoutMs;
    const callLog: AiCallRecord[] = [];
    const usage = (): AiUsage => ({
      model: this.model,
      calls: callLog.length,
      inputTokens: callLog.reduce((n, c) => n + c.inputTokens, 0),
      outputTokens: callLog.reduce((n, c) => n + c.outputTokens, 0),
      callLog,
    });
    let lastError = 'UNKNOWN';

    for (let attempt = 1; attempt <= req.maxAttempts; attempt++) {
      const remaining = deadline - Date.now();
      if (attempt > 1 && remaining < MIN_RETRY_BUDGET_MS) break;
      const call: AiCallRecord = {
        inputTokens: 0,
        outputTokens: 0,
        success: false,
        errorCode: null,
      };
      callLog.push(call);

      try {
        const response = await this.client.messages.parse(
          {
            model: this.model,
            max_tokens: req.maxTokens,
            system: req.system,
            messages: [{ role: 'user', content: req.prompt }],
            thinking: { type: 'disabled' },
            output_config: { effort: 'low', format: zodOutputFormat(req.schema) },
          },
          { timeout: remaining },
        );
        call.inputTokens = response.usage.input_tokens;
        call.outputTokens = response.usage.output_tokens;

        if (response.stop_reason === 'max_tokens') {
          lastError = call.errorCode = 'MAX_TOKENS';
          continue;
        }
        if (response.stop_reason === 'refusal') {
          lastError = call.errorCode = 'REFUSAL';
          break;
        }
        const parsed = req.schema.safeParse(response.parsed_output);
        if (!parsed.success || !req.accept(parsed.data)) {
          lastError = call.errorCode = 'INVALID_OUTPUT';
          continue;
        }
        call.success = true;
        return { ok: true, value: parsed.data, ...usage() };
      } catch (error) {
        const failure = classifyError(error);
        lastError = call.errorCode = failure.code;
        if (!failure.retryable) break;
      }
    }
    return { ok: false, errorCode: lastError, ...usage() };
  }
}
