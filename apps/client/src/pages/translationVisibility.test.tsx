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
const HINT = 'reluctant ≈ “rel-uck”: bad luck makes you slow to act';
const NOTE = 'reluctant to do — not “reluctant for doing”';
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
  collocations: ['reluctant to admit'],
  sourceType: 'BOOK',
  sourceTitle: 'Dune',
  contextSentence: 'He was reluctant to leave the planet.',
  collocationNote: NOTE,
  mnemonic: HINT,
};
/** Back-of-card details that must stay hidden until the answer is shown. */
const hiddenBits = () => [
  screen.queryByText(TR),
  screen.queryByText('— Dune'),
  screen.queryByText(NOTE),
];
const expectHidden = () => expect(hiddenBits()).toEqual([null, null, null]);
const expectShown = () => expect(hiddenBits().every((el) => el !== null)).toBe(true);
const card = (over: Partial<ReviewCard>): ReviewCard => ({
  word,
  format: 'RECOGNITION',
  cloze: null,
  phrase: null,
  leech: null,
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

describe('meaning, context and the L1 note stay hidden until the answer is shown', () => {
  it('Review (recognition): only after "Show answer"', () => {
    render(wrap(<RecognitionCard card={card({})} {...cardProps} />));
    expectHidden();
    expect(screen.getByText('/rɪˈlʌktənt/')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expectShown();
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
    expectHidden();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'reluctant' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expectShown();
  });

  it('Production: the definition is the prompt, the meaning only after checking', () => {
    render(wrap(<TypeAnswerCard card={card({ format: 'PRODUCTION' })} {...cardProps} />));
    expect(screen.getByText('unwilling and hesitant')).toBeTruthy();
    expectHidden();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expectShown();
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
    expectHidden();
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expectShown();
  });
});

describe('leech banner', () => {
  it('appears only after the answer, with the three choices', () => {
    render(
      wrap(
        <RecognitionCard
          card={card({ leech: 'BANNER', word: { ...word, mnemonic: null } })}
          {...cardProps}
        />,
      ),
    );
    expect(screen.queryByText(/keeps slipping/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(screen.getByText('This word keeps slipping — add a memory hint?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Write my own' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Write my own' }));
    expect(screen.getByLabelText('Memory hint')).toBeTruthy();
  });

  it('shows "Hint not helping? Edit it" instead once a saved hint keeps failing', () => {
    render(wrap(<RecognitionCard card={card({ leech: 'EDIT_HINT' })} {...cardProps} />));
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(screen.queryByText(/keeps slipping/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hint not helping? Edit it' }));
    expect((screen.getByLabelText('Memory hint') as HTMLTextAreaElement).value).toBe(HINT);
  });
});
