// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import type { ReadingTodayResponse } from '@lexi/shared';
import { keys } from '../api/queries';
import { ReadingView } from './ReadingView';

const today: ReadingTodayResponse = {
  available: true,
  remainingToday: 2,
  aiConfigured: true,
  passage: {
    id: 'p1',
    day: '2026-12-06',
    topic: 'a rainy day at home',
    completed: false,
    createdAt: '2026-12-06T10:00:00.000Z',
    title: 'Rain again',
    paragraphs: ['She was wary of the storm and hesitated at the door.'],
    targets: [
      {
        wordId: 'w1',
        term: 'wary',
        definition: 'careful about danger',
        translation: 'temkinli',
        surfaceForms: ['wary'],
        found: true,
      },
      {
        wordId: 'w2',
        term: 'hesitate',
        definition: 'pause before acting',
        translation: null,
        surfaceForms: ['hesitate', 'hesitated'],
        found: true,
      },
      {
        wordId: 'w3',
        term: 'candid',
        definition: 'honest',
        translation: null,
        surfaceForms: ['candid'],
        found: false,
      },
    ],
    questions: [
      {
        question: 'What does "wary" mean here?',
        options: ['careful', 'happy', 'tired'],
        answerIndex: 0,
      },
      {
        question: 'What does "hesitated" mean?',
        options: ['ran', 'paused', 'shouted'],
        answerIndex: 1,
      },
    ],
  },
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(keys.reading, today);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ReadingView />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('ReadingView', () => {
  it('underlines only target words that appear, and opens their meaning', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'candid' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'hesitated' }));
    expect(screen.getByRole('note').textContent).toContain('pause before acting');
  });

  it('needs both answers before Done and shows the correct option', () => {
    setup();
    const done = screen.getByRole('button', { name: 'Done' }) as HTMLButtonElement;
    expect(done.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'happy' }));
    expect(screen.getByText("Not quite — it's “careful”")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'paused' }));
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(done.disabled).toBe(false);
  });

  it('shows the generated-text note only the first time', () => {
    setup();
    expect(screen.getByText(/Generated practice text/)).toBeTruthy();
    cleanup();
    setup();
    expect(screen.queryByText(/Generated practice text/)).toBeNull();
  });
});
