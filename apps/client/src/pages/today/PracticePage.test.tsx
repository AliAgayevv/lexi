// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { wordCard } from '../../test/wordCard';
import { PracticeRounds } from './PracticePage';

const setup = (terms: string[]) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PracticeRounds words={terms.map((t) => wordCard({ id: `w-${t}`, term: t }))} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const shownTerm = () =>
  ['wary', 'candid'].find((t) => screen.queryByText(t, { exact: true }) !== null) ?? '';
const answer = (knewIt: boolean) => {
  fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
  fireEvent.click(screen.getByRole('button', { name: knewIt ? 'Knew it' : 'Not yet' }));
};

afterEach(cleanup);

describe('PracticeRounds', () => {
  it('ends the round on "Not yet" for the last word instead of asking it again', () => {
    setup(['conceivable']);
    answer(false);
    expect(screen.getByText('Round 1 done')).toBeTruthy();
    expect(screen.getByText('Not yet:').parentElement?.textContent).toBe('Not yet: conceivable');
  });

  it('brings a missed word back once, after the others, then moves on', () => {
    setup(['wary', 'candid']);
    const first = shownTerm();
    answer(false);
    expect(shownTerm()).not.toBe(first);
    answer(true);
    expect(shownTerm()).toBe(first);
    answer(false);
    expect(screen.getByText('Round 1 done')).toBeTruthy();
    expect(screen.getByText('1 of 2 words on the first try.')).toBeTruthy();
    expect(screen.getByText('Not yet:').parentElement?.textContent).toBe(`Not yet: ${first}`);
  });

  it('does not list a word as "Not yet" once it was known on its second try', () => {
    setup(['wary', 'candid']);
    answer(false);
    answer(true);
    answer(true);
    expect(screen.getByText('1 of 2 words on the first try.')).toBeTruthy();
    expect(screen.queryByText('Not yet:')).toBeNull();
  });
});
