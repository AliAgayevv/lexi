// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReviewCard, WordCard } from '@lexi/shared';
import { keys } from '../api/queries';
import { Quiz } from './Quiz';
import { RecognitionCard, TypeAnswerCard } from './today/ReviewStep';

const TR = 'isteksiz, gönülsüz';
const word: WordCard = {
  id: 'w1',
  term: 'reluctant',
  definition: 'unwilling and hesitant',
  examples: ['She was reluctant to admit it.'],
  partOfSpeech: 'adjective',
  notes: null,
  translation: TR,
  phonetic: '/rɪˈlʌktənt/',
  audioUrl: null,
  entryType: 'WORD',
  origin: null,
  collocations: [],
  collocationNote: null,
  sourceType: null,
  sourceTitle: null,
  contextSentence: null,
  mnemonic: null,
};
const card = (over: Partial<ReviewCard>): ReviewCard => ({
  word,
  format: 'RECOGNITION',
  cloze: null,
  phrase: null,
  isRetry: false,
  previews: null,
  ...over,
});

function wrap(children: ReactNode, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(keys.quiz('w1'), { word });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const cardProps = { busy: false, onRate: vi.fn(), error: null };

afterEach(cleanup);

describe('the native-language meaning stays hidden until the answer is shown', () => {
  it('Review (recognition): only after "Show answer"', () => {
    render(wrap(<RecognitionCard card={card({})} {...cardProps} />));
    expect(screen.queryByText(TR)).toBeNull();
    expect(screen.getByText('/rɪˈlʌktənt/')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(screen.getByText(TR)).toBeTruthy();
  });

  it('Cloze: only after checking the answer', () => {
    const cloze = card({
      format: 'CLOZE',
      cloze: {
        text: 'She was _____ to admit it.',
        answer: 'reluctant',
        accepted: ['reluctant'],
      },
    });
    render(wrap(<TypeAnswerCard card={cloze} {...cardProps} />));
    expect(screen.queryByText(TR)).toBeNull();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'reluctant' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText(TR)).toBeTruthy();
  });

  it('Production: the definition is the prompt, the meaning only after checking', () => {
    render(wrap(<TypeAnswerCard card={card({ format: 'PRODUCTION' })} {...cardProps} />));
    expect(screen.getByText('unwilling and hesitant')).toBeTruthy();
    expect(screen.queryByText(TR)).toBeNull();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText(TR)).toBeTruthy();
  });

  it('Quiz: only after "Show answer"', () => {
    render(
      wrap(
        <Routes>
          <Route path="/quiz/:wordId" element={<Quiz />} />
        </Routes>,
        '/quiz/w1',
      ),
    );
    expect(screen.getByText('reluctant')).toBeTruthy();
    expect(screen.queryByText(TR)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(screen.getByText(TR)).toBeTruthy();
  });
});
