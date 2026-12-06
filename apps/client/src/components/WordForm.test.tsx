// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SettingsResponse, WordSuggestResponse } from '@lexi/shared';
import { keys } from '../api/queries';
import type * as Queries from '../api/queries';
import { WordForm } from './WordForm';

const suggestWords = vi.fn<(terms: string[]) => Promise<WordSuggestResponse>>();
vi.mock('../api/queries', async (importOriginal) => ({
  ...(await importOriginal<typeof Queries>()),
  suggestWords: (terms: string[]) => suggestWords(terms),
}));

const settings: SettingsResponse = {
  settings: {
    newWordsPerDay: 6,
    quizTimes: [],
    timezone: 'Europe/London',
    dailyAiCallLimit: 40,
    quietHoursStart: null,
    quietHoursEnd: null,
    dailySuggestLimit: 100,
    nativeLanguage: 'tr',
    suggestTranslation: true,
    introRecallTarget: 2,
    leechThreshold: 4,
    queueOrder: 'FIFO',
    dailyReadingLimit: 3,
  },
  vapidPublicKey: null,
  aiConfigured: true,
  dictionaryProvider: 'freedictionary',
};

const response: WordSuggestResponse = {
  remainingToday: 99,
  results: [
    {
      term: 'lather',
      source: 'DICTIONARY_AI',
      suggestion: {
        term: 'lather',
        found: true,
        partOfSpeech: 'noun',
        definition: 'white foam from soap and water',
        examples: ['Rub the soap into a lather.'],
        note: null,
        senseNote: null,
        translation: 'köpük',
        confusableWith: ['ladder'],
        entryType: 'WORD',
        collocations: [],
        l1Mismatch: false,
        collocationNote: null,
        origin: null,
      },
      phonetic: '/ˈlæðɚ/',
      audioUrl: null,
      senses: [
        { partOfSpeech: 'noun', definition: 'Foam made by soap and water.' },
        { partOfSpeech: 'noun', definition: 'A state of agitation.' },
      ],
      similar: [{ id: 'w-ladder', term: 'ladder', confusableGroup: null }],
    },
  ],
};

function setup(isDuplicate = async () => false) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(keys.settings, settings);
  const onSubmit = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <WordForm submitLabel="Add to queue" onSubmit={onSubmit} suggest={{ isDuplicate }} />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Word'), { target: { value: 'lather' } });
  return { onSubmit };
}

const meaning = () => screen.getByLabelText('Turkish meaning (optional)') as HTMLInputElement;
const definition = () => screen.getByLabelText('Definition (English)') as HTMLTextAreaElement;

afterEach(() => {
  cleanup();
  suggestWords.mockReset();
});

describe('WordForm suggestions', () => {
  it('fills the fields but never saves by itself', async () => {
    suggestWords.mockResolvedValue(response);
    const { onSubmit } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    await waitFor(() => expect(definition().value).toBe('white foam from soap and water'));
    expect(meaning().value).toBe('köpük');
    expect(screen.getAllByText('Dictionary + AI')).toHaveLength(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not call the AI for a duplicate unless asked', async () => {
    suggestWords.mockResolvedValue(response);
    setup(async () => true);
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    await screen.findByText(/already in your list/);
    expect(suggestWords).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Suggest anyway' }));
    await waitFor(() => expect(suggestWords).toHaveBeenCalledWith(['lather']));
  });

  it('"Other meanings" clears an AI meaning, but keeps one the user typed', async () => {
    suggestWords.mockResolvedValue(response);
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    await waitFor(() => expect(meaning().value).toBe('köpük'));

    fireEvent.change(screen.getByLabelText('Other meanings'), { target: { value: '1' } });
    expect(definition().value).toBe('A state of agitation.');
    expect(meaning().value).toBe('');

    fireEvent.change(meaning(), { target: { value: 'telaş' } });
    fireEvent.change(screen.getByLabelText('Other meanings'), { target: { value: '0' } });
    expect(definition().value).toBe('Foam made by soap and water.');
    expect(meaning().value).toBe('telaş');
  });

  it('assigns the similar-word group only after "Add to group"', async () => {
    suggestWords.mockResolvedValue(response);
    const { onSubmit } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    await screen.findByText('Similar to: ladder');
    const group = screen.getByLabelText('Similar-word group') as HTMLInputElement;
    expect(group.value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Add to group' }));
    expect(group.value).toBe('ladder/lather');
    fireEvent.click(screen.getByRole('button', { name: 'Add to queue' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ definitionSource: 'DICTIONARY_AI', translation: 'köpük' }),
      [{ id: 'w-ladder', group: 'ladder/lather' }],
    );
  });

  it('fills type, collocations, the L1 note and an idiom origin, and saves them', async () => {
    const base = response.results[0];
    if (!base?.suggestion) throw new Error('fixture');
    suggestWords.mockResolvedValue({
      ...response,
      results: [
        {
          ...base,
          similar: [],
          suggestion: {
            ...base.suggestion,
            confusableWith: [],
            entryType: 'IDIOM',
            collocations: ['work up a lather'],
            l1Mismatch: true,
            collocationNote: "work up a lather — not 'make a lather'",
            origin: 'a horse sweating so hard it foams',
          },
        },
      ],
    });
    const { onSubmit } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    await screen.findByText('work up a lather');
    expect((screen.getByLabelText('Type') as HTMLSelectElement).value).toBe('IDIOM');
    expect((screen.getByLabelText('Origin (optional)') as HTMLTextAreaElement).value).toBe(
      'a horse sweating so hard it foams',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add to queue' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        entryType: 'IDIOM',
        collocations: ['work up a lather'],
        l1Mismatch: true,
        collocationNote: "work up a lather — not 'make a lather'",
        origin: 'a horse sweating so hard it foams',
      }),
      [],
    );
  });
});
