import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import type { SentenceFeedback } from '@lexi/shared';
import { AnthropicProvider } from './anthropicProvider.js';
import { buildSentenceFeedbackPrompt } from './prompts.js';

const good: SentenceFeedback = {
  verdict: 'CORRECT',
  correctedText: 'She kept meticulous notes.',
  explanation: 'Natural and correct.',
  perWord: [{ term: 'meticulous', verdict: 'CORRECT', note: '' }],
};

interface FakeResponse {
  stop_reason: string;
  parsed_output: unknown;
  usage: { input_tokens: number; output_tokens: number };
}

const reply = (parsed: unknown, stop = 'end_turn'): FakeResponse => ({
  stop_reason: stop,
  parsed_output: parsed,
  usage: { input_tokens: 300, output_tokens: 80 },
});

function providerWith(...results: (FakeResponse | Error)[]) {
  const parse = vi.fn();
  for (const r of results) {
    if (r instanceof Error) parse.mockRejectedValueOnce(r);
    else parse.mockResolvedValueOnce(r);
  }
  const client = { messages: { parse } } as unknown as Anthropic;
  return { provider: new AnthropicProvider('key', 'claude-haiku-5-5', 20_000, client), parse };
}

const input = {
  words: [{ term: 'meticulous', definition: 'very careful', partOfSpeech: 'adjective' }],
  text: 'She kept meticulous notes.',
  mode: 'PER_WORD' as const,
};
const options = { maxAttempts: 2, isAcceptable: () => true };

describe('AnthropicProvider.sentenceFeedback', () => {
  it('returns validated feedback with token usage', async () => {
    const { provider, parse } = providerWith(reply(good));
    const result = await provider.sentenceFeedback(input, options);
    expect(result).toMatchObject({
      ok: true,
      feedback: good,
      calls: 1,
      inputTokens: 300,
      outputTokens: 80,
    });

    const params = parse.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(params).toMatchObject({
      model: 'claude-haiku-5-5',
      max_tokens: 1000,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
    expect(params).not.toHaveProperty('temperature');
  });

  it('retries once on invalid output and sums usage across calls', async () => {
    const { provider } = providerWith(reply({ verdict: 'MAYBE' }), reply(good));
    const result = await provider.sentenceFeedback(input, options);
    expect(result).toMatchObject({ ok: true, calls: 2, inputTokens: 600, outputTokens: 160 });
  });

  it('treats stop_reason max_tokens as an error and retries', async () => {
    const { provider } = providerWith(reply(null, 'max_tokens'), reply(null, 'max_tokens'));
    const result = await provider.sentenceFeedback(input, options);
    expect(result).toMatchObject({ ok: false, errorCode: 'MAX_TOKENS', calls: 2 });
  });

  it('fails when the semantic check rejects the answer twice', async () => {
    const { provider } = providerWith(reply(good), reply(good));
    const result = await provider.sentenceFeedback(input, {
      maxAttempts: 2,
      isAcceptable: () => false,
    });
    expect(result).toMatchObject({ ok: false, errorCode: 'INVALID_OUTPUT', calls: 2 });
  });

  it('does not retry a refusal', async () => {
    const { provider, parse } = providerWith(reply(null, 'refusal'), reply(good));
    const result = await provider.sentenceFeedback(input, options);
    expect(result).toMatchObject({ ok: false, errorCode: 'REFUSAL', calls: 1 });
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('retries a timeout but not an authentication error', async () => {
    const timeout = new Anthropic.APIConnectionTimeoutError();
    const { provider: p1 } = providerWith(timeout, reply(good));
    expect(await p1.sentenceFeedback(input, options)).toMatchObject({ ok: true, calls: 2 });

    const auth = new Anthropic.AuthenticationError(401, undefined, 'bad key', new Headers());
    const { provider: p2, parse } = providerWith(auth, reply(good));
    expect(await p2.sentenceFeedback(input, options)).toMatchObject({
      ok: false,
      errorCode: 'API_401',
    });
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('respects maxAttempts = 1 (daily limit nearly used up)', async () => {
    const { provider, parse } = providerWith(reply({}), reply(good));
    const result = await provider.sentenceFeedback(input, { ...options, maxAttempts: 1 });
    expect(result).toMatchObject({ ok: false, calls: 1 });
    expect(parse).toHaveBeenCalledTimes(1);
  });
});

describe('buildSentenceFeedbackPrompt', () => {
  it('lists the target words and fences the learner text', () => {
    const prompt = buildSentenceFeedbackPrompt({
      ...input,
      words: [...input.words, { term: 'wary', definition: 'cautious', partOfSpeech: null }],
      mode: 'PARAGRAPH',
    });
    expect(prompt).toContain('1. meticulous (adjective): very careful');
    expect(prompt).toContain('2. wary: cautious');
    expect(prompt).toContain('one short paragraph');
    expect(prompt).toMatch(/<learner_text>\nShe kept meticulous notes\.\n<\/learner_text>/);
  });
});

describe('AnthropicProvider.suggestWordFields', () => {
  const suggestion = (term: string) => ({
    term,
    found: true,
    partOfSpeech: 'verb',
    definition: 'to change or influence',
    examples: [`It will ${term} us.`],
    note: null,
    senseNote: null,
    translation: 'etkilemek',
    confusableWith: [],
    entryType: 'WORD',
    collocations: [],
    l1Mismatch: false,
    collocationNote: null,
    origin: null,
  });
  const suggestInput = {
    terms: [
      { term: 'affect', candidates: [] },
      { term: 'deter', candidates: [] },
    ],
    translateTo: 'Turkish',
    nativeLanguage: 'Turkish',
  };

  it('uses 400 + 350 max tokens per term and the low-effort settings', async () => {
    const { provider, parse } = providerWith(
      reply({ suggestions: [suggestion('affect'), suggestion('deter')] }),
    );
    const result = await provider.suggestWordFields(suggestInput, { maxAttempts: 2 });
    expect(result.ok).toBe(true);
    expect(parse.mock.calls[0]?.[0]).toMatchObject({
      max_tokens: 1100,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
  });

  it('retries when a card is missing and logs every call', async () => {
    const { provider } = providerWith(
      reply({ suggestions: [suggestion('affect')] }),
      reply({ suggestions: [suggestion('affect'), suggestion('deter')] }),
    );
    const result = await provider.suggestWordFields(suggestInput, { maxAttempts: 2 });
    expect(result).toMatchObject({ ok: true, calls: 2 });
    expect(result.callLog.map((c) => [c.success, c.errorCode])).toEqual([
      [false, 'INVALID_OUTPUT'],
      [true, null],
    ]);
  });

  it('treats a max_tokens stop as an error', async () => {
    const { provider } = providerWith(reply({}, 'max_tokens'), reply({}, 'max_tokens'));
    const result = await provider.suggestWordFields(suggestInput, { maxAttempts: 2 });
    expect(result).toMatchObject({ ok: false, errorCode: 'MAX_TOKENS', calls: 2 });
  });
});

describe('AnthropicProvider.mnemonicHints', () => {
  const input = {
    term: 'reluctant',
    definition: 'unwilling',
    partOfSpeech: 'adjective',
    nativeLanguage: 'Turkish',
  };

  it('uses structured output with the low-effort settings', async () => {
    const { provider, parse } = providerWith(reply({ parts: null, keyword: 'a hint' }));
    const result = await provider.mnemonicHints(input, { maxAttempts: 2 });
    expect(result.ok && result.mnemonic).toEqual({ parts: null, keyword: 'a hint' });
    expect(parse.mock.calls[0]?.[0]).toMatchObject({
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
  });

  it('treats max_tokens as an error and retries once', async () => {
    const { provider } = providerWith(reply({}, 'max_tokens'), reply({}, 'max_tokens'));
    const result = await provider.mnemonicHints(input, { maxAttempts: 2 });
    expect(result.ok).toBe(false);
    expect(result.callLog.map((c) => c.errorCode)).toEqual(['MAX_TOKENS', 'MAX_TOKENS']);
  });
});

describe('AnthropicProvider.readingPassage', () => {
  const input = {
    topic: 'a delayed train',
    targets: [{ term: 'wary', definition: 'careful', partOfSpeech: null }],
  };
  const good = {
    title: 'Late',
    paragraphs: [Array.from({ length: 140 }, () => 'word').join(' ')],
    targets: [{ term: 'wary', surfaceForms: ['wary'] }],
    questions: [0, 1].map(() => ({ question: 'q?', options: ['a', 'b', 'c'], answerIndex: 1 })),
  };

  it('retries once when the passage is malformed, with structured low-effort output', async () => {
    const { provider, parse } = providerWith(reply({ ...good, questions: [] }), reply(good));
    const result = await provider.readingPassage(input, { maxAttempts: 2 });
    expect(result.ok && result.reading.title).toBe('Late');
    expect(parse).toHaveBeenCalledTimes(2);
    expect(parse.mock.calls[0]?.[0]).toMatchObject({
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
  });
});
