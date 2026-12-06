// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { wordCard } from '../../test/wordCard';
import { StudyWord } from './NewWordsStep';

afterEach(cleanup);

const full = wordCard({
  term: 'learn the ropes',
  entryType: 'IDIOM',
  definition: 'to learn how to do a job',
  translation: 'işin inceliklerini öğrenmek',
  examples: ['It took me a month to learn the ropes.', 'New staff learn the ropes quickly.'],
  notes: 'informal',
  collocations: ['quickly learn the ropes'],
  collocationNote: 'not “learn the strings”',
  origin: 'new sailors had to learn which rope does what',
  sourceTitle: 'The Office',
  sourceType: 'SERIES',
  contextSentence: 'You will learn the ropes in no time.',
});

const renderWord = (word = full) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StudyWord word={word} index={0} total={2} onBack={vi.fn()} onNext={vi.fn()} />
    </QueryClientProvider>,
  );

describe('NewWord screen', () => {
  it('shows only the essentials, with "More" collapsed by default', () => {
    renderWord();
    expect(screen.getByText('to learn how to do a job')).toBeTruthy();
    expect(screen.getByText('işin inceliklerini öğrenmek')).toBeTruthy();
    expect(screen.getByText(/It took me a month to/)).toBeTruthy();
    // The idiom's origin is the memory aid: outside "More".
    expect(screen.getByText('new sailors had to learn which rope does what')).toBeTruthy();

    const more = screen.getByRole('button', { name: 'More' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(/New staff/)).toBeNull();
    expect(screen.queryByText('informal')).toBeNull();
    expect(screen.queryByText('quickly learn the ropes')).toBeNull();
    expect(screen.queryByText('not “learn the strings”')).toBeNull();
    expect(screen.queryByText(/in no time/)).toBeNull();
    expect(screen.queryByText('— The Office')).toBeNull();

    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/New staff/)).toBeTruthy();
    expect(screen.getByText('informal')).toBeTruthy();
    expect(screen.getByText('quickly learn the ropes')).toBeTruthy();
    expect(screen.getByText('not “learn the strings”')).toBeTruthy();
    expect(screen.getByText(/in no time/)).toBeTruthy();
    expect(screen.getByText('— The Office')).toBeTruthy();
  });

  it('has no "More" when there is nothing more', () => {
    renderWord(wordCard());
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  });

  it('shows no origin for plain words', () => {
    renderWord(wordCard({ origin: 'should not show' }));
    expect(screen.queryByText('should not show')).toBeNull();
  });
});
