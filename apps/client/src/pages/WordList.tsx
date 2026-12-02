import { useDeferredValue, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { WORD_STATUSES, type WordDto, type WordStatus } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { useDeleteWord, useRequeueWord, useUsage, useWords } from '../api/queries';
import { SpeakButton } from '../components/SpeakButton';
import { Button, Loading, Notice, PageTitle, TextInput, cx } from '../components/ui';
import { formatNumber, formatUsd, plural, relativeDue } from '../lib/format';

const STATUS_LABEL: Record<WordStatus, string> = {
  QUEUED: 'Queued',
  LEARNING: 'Learning',
  LEARNED: 'Learned',
};

export function WordList() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<WordStatus | undefined>(undefined);
  const q = useDeferredValue(search.trim());
  const words = useWords({ ...(q ? { q } : {}), ...(status ? { status } : {}) });
  const counts = words.data?.counts;

  return (
    <div className="space-y-6">
      <PageTitle
        aside={counts ? `${counts.queued + counts.learning + counts.learned} words` : null}
      >
        Words
      </PageTitle>
      <TextInput
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search"
        aria-label="Search words"
      />
      <div className="flex flex-wrap gap-2 text-sm">
        <FilterChip active={status === undefined} onClick={() => setStatus(undefined)}>
          All
        </FilterChip>
        {WORD_STATUSES.map((s) => (
          <FilterChip key={s} active={status === s} onClick={() => setStatus(s)}>
            {STATUS_LABEL[s]}{' '}
            {counts && (
              <span className="opacity-60">
                {counts[s.toLowerCase() as 'queued' | 'learning' | 'learned']}
              </span>
            )}
          </FilterChip>
        ))}
      </div>

      {words.isPending ? (
        <Loading />
      ) : words.isError ? (
        <Notice tone="error">{errorMessage(words.error)}</Notice>
      ) : words.data.words.length === 0 ? (
        <p className="py-10 text-center text-stone-500">
          No words here yet.{' '}
          <Link to="/add" className="underline underline-offset-4">
            Add some
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {words.data.words.map((w) => (
            <WordRow key={w.id} word={w} />
          ))}
        </ul>
      )}
      <UsageSummary />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'rounded-full border px-3 py-1.5',
        active
          ? 'border-stone-900 bg-stone-900 text-stone-50 dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
          : 'border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-300',
      )}
    >
      {children}
    </button>
  );
}

function WordRow({ word }: { word: WordDto }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useDeleteWord();
  const requeue = useRequeueWord();

  const meta =
    word.status === 'QUEUED'
      ? 'in queue'
      : word.state === 'NEW'
        ? // Introduced but not yet scheduled: its first rating comes from tomorrow's sentence task.
          'sentence task next'
        : `next ${relativeDue(word.due)}${word.lapses > 0 ? ` · ${plural(word.lapses, 'lapse')}` : ''}`;

  return (
    <li className="py-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-baseline justify-between gap-4 text-left"
      >
        <span className="font-serif text-xl">{word.term}</span>
        <span className="shrink-0 text-sm text-stone-500">
          <span className="mr-2">{STATUS_LABEL[word.status]}</span>
          {meta}
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="text-lg">{word.definition}</p>
          <ul className="space-y-1">
            {word.examples.map((e) => (
              <li
                key={e}
                className="flex items-start gap-1 font-serif italic text-stone-600 dark:text-stone-400"
              >
                <span className="flex-1 pt-1">“{e}”</span>
                <SpeakButton text={e} label="Read example" />
              </li>
            ))}
          </ul>
          {word.confusableGroup && (
            <p className="text-sm text-stone-500">Confusable group: {word.confusableGroup}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/words/${word.id}/edit`}
              className="inline-flex min-h-10 items-center rounded-xl border border-stone-300 px-4 text-base dark:border-stone-700"
            >
              Edit
            </Link>
            {word.status !== 'QUEUED' && (
              <Button
                variant="secondary"
                className="min-h-10"
                disabled={requeue.isPending}
                onClick={() => requeue.mutate(word.id)}
              >
                Move back to queue
              </Button>
            )}
            {confirmDelete ? (
              <Button
                variant="danger"
                className="min-h-10"
                disabled={remove.isPending}
                onClick={() => remove.mutate(word.id)}
              >
                Really delete?
              </Button>
            ) : (
              <Button variant="ghost" className="min-h-10" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            )}
          </div>
          {(remove.isError || requeue.isError) && (
            <Notice tone="error">{errorMessage(remove.error ?? requeue.error)}</Notice>
          )}
        </div>
      )}
    </li>
  );
}

function UsageSummary() {
  const usage = useUsage();
  if (!usage.data) return null;
  const u = usage.data;
  return (
    <footer className="border-t border-stone-200 pt-6 text-sm text-stone-500 dark:border-stone-800">
      <p>
        AI feedback this month: {plural(u.calls, 'call')} · {formatNumber(u.inputTokens)} in /{' '}
        {formatNumber(u.outputTokens)} out tokens · ≈ {formatUsd(u.estimatedCostUsd)}
      </p>
      <p>
        Today: {u.today.calls} of {u.today.limit} calls · {u.model}
      </p>
    </footer>
  );
}
