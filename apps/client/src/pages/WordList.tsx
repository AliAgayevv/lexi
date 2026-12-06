import { Search } from 'lucide-react';
import { useDeferredValue, useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  ENTRY_TYPE_LABELS,
  ENTRY_TYPES,
  FREQUENCY_HINT,
  frequencyBand,
  type EntryType,
  type WordDto,
  type WordStatus,
} from '@lexi/shared';
import { errorMessage } from '../api/http';
import {
  useDeleteWord,
  useEncounters,
  useRequeueWord,
  useSourceTitles,
  useUsage,
  useWords,
} from '../api/queries';
import { MetAgain } from '../components/MetAgain';
import { DictionaryAttribution } from '../components/DictionaryAttribution';
import { RetentionCard } from '../components/RetentionCard';
import {
  Definition,
  Phonetic,
  ExampleBox,
  FeedbackBanner,
  FilterChip,
  FrequencyPill,
  Loading,
  MnemonicNote,
  PageHeader,
  Select,
  SourceQuote,
  SmallButton,
  Spacer,
  SpeakerButton,
  StatusPill,
  cx,
} from '../components/ui';
import { compactNumber, costLabel, dueLabel, modelLabel, monthName, plural } from '../lib/format';

const FILTERS: { label: string; status: WordStatus | undefined }[] = [
  { label: 'All', status: undefined },
  { label: 'Learning', status: 'LEARNING' },
  { label: 'Learned', status: 'LEARNED' },
  { label: 'Queued', status: 'QUEUED' },
];

export function WordList() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<WordStatus | undefined>(undefined);
  const [entryType, setEntryType] = useState<EntryType | ''>('');
  const [sourceTitle, setSourceTitle] = useState('');
  const searchId = useId();
  const typeId = useId();
  const sourceId = useId();
  const q = useDeferredValue(search.trim());
  const titles = useSourceTitles();
  const words = useWords({
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
    ...(entryType ? { entryType } : {}),
    ...(sourceTitle ? { sourceTitle } : {}),
  });
  const counts = words.data?.counts;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3.5 px-5 pt-6 pb-4">
      <PageHeader
        title="Words"
        meta={counts ? `${counts.queued + counts.learning + counts.learned} total` : undefined}
      />

      <RetentionCard />

      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          Search words
        </label>
        <Search
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute top-3.5 left-3.5 text-muted"
          aria-hidden="true"
        />
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search words or definitions"
          className="h-[46px] w-full rounded-xl border-[1.5px] border-border-input bg-surface pr-3.5 pl-[42px] text-base text-ink focus:border-accent focus:ring-[3px] focus:ring-accent/15 focus:outline-none"
        />
      </div>

      <div role="group" aria-label="Filter by status" className="flex gap-1.5">
        {FILTERS.map((f) => (
          <FilterChip
            key={f.label}
            pressed={status === f.status}
            onClick={() => setStatus(f.status)}
          >
            {f.label}
          </FilterChip>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={typeId} className="sr-only">
            Filter by type
          </label>
          <Select
            id={typeId}
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as EntryType | '')}
          >
            <option value="">All types</option>
            {ENTRY_TYPES.map((t) => (
              <option key={t} value={t}>
                {ENTRY_TYPE_LABELS[t]}s
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor={sourceId} className="sr-only">
            Filter by source
          </label>
          <Select
            id={sourceId}
            value={sourceTitle}
            onChange={(e) => setSourceTitle(e.target.value)}
            disabled={(titles.data?.all.length ?? 0) === 0 && sourceTitle === ''}
          >
            <option value="">All sources</option>
            {(titles.data?.all ?? []).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {words.isPending ? (
        <Loading />
      ) : words.isError ? (
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(words.error)}
        </FeedbackBanner>
      ) : words.data.words.length === 0 ? (
        <p className="m-0 py-10 text-center text-[15px] text-muted">
          No words here yet.{' '}
          <Link to="/add" className="font-semibold text-accent hover:text-accent-hover">
            Add some
          </Link>
        </p>
      ) : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl border border-border bg-surface p-0">
          {words.data.words.map((w, i) => (
            <WordRow key={w.id} word={w} first={i === 0} />
          ))}
        </ul>
      )}

      <Spacer />
      <UsageCard />
    </main>
  );
}

function dueText(word: WordDto): string {
  if (word.status === 'QUEUED') return 'In queue';
  // Introduced but not yet scheduled: its first rating comes from the next sentence task.
  if (word.state === 'NEW') return 'Sentence task';
  return dueLabel(word.due);
}

/** One row; tap to expand the details and actions in place. */
function WordRow({ word, first }: { word: WordDto; first: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useDeleteWord();
  const requeue = useRequeueWord();
  const navigate = useNavigate();
  const detailsId = useId();
  const band = frequencyBand(word.frequencyRank, word.entryType);

  return (
    <li className={cx(!first && 'border-t border-border')}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={detailsId}
        className="flex min-h-[63px] w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-bg/60"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="max-w-full truncate text-base font-semibold">{word.term}</span>
            {word.entryType !== 'WORD' && (
              <span className="shrink-0 text-xs font-medium text-muted">
                {ENTRY_TYPE_LABELS[word.entryType]}
              </span>
            )}
            {band && <FrequencyPill band={band} />}
          </span>
          {/* Expanded rows show the full definition below instead. */}
          {!open && <span className="truncate text-[13px] text-muted">{word.definition}</span>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusPill status={word.status} />
          <span className="text-xs text-muted">{dueText(word)}</span>
        </div>
      </button>
      {open && (
        <div id={detailsId} className="flex flex-col gap-3 px-4 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              {word.phonetic && <Phonetic>{word.phonetic}</Phonetic>}
              <Definition translation={word.translation}>{word.definition}</Definition>
            </div>
            <SpeakerButton text={word.term} audioUrl={word.audioUrl} iconSize={18} />
          </div>
          {word.examples.map((e) => (
            <ExampleBox key={e} sentence={e} term={word.term} />
          ))}
          {word.mnemonic && <MnemonicNote text={word.mnemonic} />}
          {word.contextSentence && (
            <SourceQuote
              sentence={word.contextSentence}
              title={word.sourceTitle}
              term={word.term}
            />
          )}
          <Encounters word={word} />
          {word.definitionSource === 'DICTIONARY_AI' && <DictionaryAttribution />}
          {band && <p className="m-0 text-[13px] text-muted">{FREQUENCY_HINT}</p>}
          {(word.confusableGroup || word.lapses > 0) && (
            <p className="m-0 text-[13px] text-muted">
              {word.confusableGroup && `Similar-word group: ${word.confusableGroup}`}
              {word.confusableGroup && word.lapses > 0 && ' · '}
              {word.lapses > 0 && plural(word.lapses, 'lapse')}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <SmallButton onClick={() => void navigate(`/words/${word.id}/edit`)}>Edit</SmallButton>
            {word.status !== 'QUEUED' && (
              <SmallButton disabled={requeue.isPending} onClick={() => requeue.mutate(word.id)}>
                Move back to queue
              </SmallButton>
            )}
            {confirmDelete ? (
              <SmallButton
                tone="danger"
                disabled={remove.isPending}
                onClick={() => remove.mutate(word.id)}
              >
                Really delete?
              </SmallButton>
            ) : (
              <SmallButton tone="danger" onClick={() => setConfirmDelete(true)}>
                Delete
              </SmallButton>
            )}
          </div>
          {(remove.isError || requeue.isError) && (
            <FeedbackBanner tone="wrong" alert>
              {errorMessage(remove.error ?? requeue.error)}
            </FeedbackBanner>
          )}
        </div>
      )}
    </li>
  );
}

/** "Seen N× outside reviews", the latest encounters and "I met it again". */
function Encounters({ word }: { word: WordDto }) {
  const list = useEncounters(word.id, word.encounterCount > 0);
  const count = list.data?.count ?? word.encounterCount;
  return (
    <div className="flex flex-col gap-2">
      {count > 0 && (
        <>
          <p className="m-0 text-[13px] font-semibold text-text-2">Seen {count}× outside reviews</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {(list.data?.encounters ?? []).slice(0, 5).map((e) => (
              <li key={e.id} className="text-[13px] leading-normal text-muted">
                {e.kind === 'READING' ? 'Daily reading' : (e.sourceTitle ?? 'In the wild')}
                {e.kind === 'READING' && e.sourceTitle ? ` · ${e.sourceTitle}` : ''} ·{' '}
                {shortDate(e.createdAt)}
                {e.contextSentence && (
                  <span className="block text-text-2 italic">“{e.contextSentence}”</span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <MetAgain wordId={word.id} term={word.term} />
    </div>
  );
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** "AI feedback · December — 38 checks · 34.6k tokens · Haiku 5.5 — ≈ $0.01". */
function UsageCard() {
  const usage = useUsage();
  if (!usage.data) return null;
  const u = usage.data;
  const feedback = u.byPurpose.SENTENCE_FEEDBACK;
  const suggest = u.byPurpose.WORD_SUGGEST;
  return (
    <section
      aria-label="AI usage"
      className="flex items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-3.5"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-semibold text-text-2">
          AI usage · {monthName(u.month)}
        </span>
        <span className="text-[13px] text-muted">
          {plural(feedback.calls, 'check')} · {plural(suggest.calls, 'suggestion call')}
        </span>
        <span className="text-[13px] text-muted">
          {compactNumber(u.inputTokens + u.outputTokens)} tokens · {modelLabel(u.model)}
        </span>
      </div>
      <span className="shrink-0 font-display text-xl font-semibold">
        {costLabel(u.estimatedCostUsd)}
      </span>
    </section>
  );
}
