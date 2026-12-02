import { useMemo, useState } from 'react';
import {
  ERROR_CODES,
  parseBulkLines,
  type BulkCreateResponse,
  type DuplicateCheckResponse,
  type WordInput,
} from '@lexi/shared';
import { ApiRequestError, errorMessage } from '../api/http';
import { checkDuplicates, useBulkCreate, useCreateWord, useWords } from '../api/queries';
import { WordForm } from '../components/WordForm';
import { Button, Notice, PageTitle, TextArea, cx } from '../components/ui';
import { plural } from '../lib/format';

export function AddWords() {
  const [tab, setTab] = useState<'single' | 'bulk'>('single');
  const words = useWords({ status: 'QUEUED' });
  const queued = words.data?.counts.queued;

  return (
    <div>
      <PageTitle aside={queued === undefined ? null : `Queue: ${plural(queued, 'word')}`}>
        Add words
      </PageTitle>
      <div
        className="mb-6 flex gap-1 rounded-xl bg-stone-200/60 p-1 text-sm dark:bg-stone-900"
        role="tablist"
      >
        {(['single', 'bulk'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cx(
              'flex-1 rounded-lg px-3 py-2',
              tab === t ? 'bg-white font-medium shadow-sm dark:bg-stone-800' : 'text-stone-500',
            )}
          >
            {t === 'single' ? 'One word' : 'Paste many'}
          </button>
        ))}
      </div>
      {tab === 'single' ? <SingleWord /> : <BulkWords />}
    </div>
  );
}

function SingleWord() {
  const create = useCreateWord();
  const [formKey, setFormKey] = useState(0);
  const [duplicates, setDuplicates] = useState<DuplicateCheckResponse['duplicates']>([]);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [added, setAdded] = useState<string | null>(null);

  const onTermBlur = (term: string) => {
    if (term.trim() === '') return setDuplicates([]);
    checkDuplicates(term.trim())
      .then((r) => setDuplicates(r.duplicates))
      .catch(() => setDuplicates([]));
    return undefined;
  };

  const submit = (input: WordInput) => {
    setAdded(null);
    create.mutate(
      { ...input, allowDuplicate },
      {
        onSuccess: (res) => {
          setAdded(res.word.term);
          setDuplicates([]);
          setAllowDuplicate(false);
          setFormKey((k) => k + 1);
        },
        onError: (err) => {
          if (err instanceof ApiRequestError && err.code === ERROR_CODES.DUPLICATE_TERM) {
            onTermBlur(input.term);
          }
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      {added && <Notice tone="success">“{added}” is in your queue.</Notice>}
      <WordForm
        key={formKey}
        submitLabel="Add to queue"
        busy={create.isPending}
        onSubmit={submit}
        onTermBlur={onTermBlur}
      >
        {duplicates.length > 0 && (
          <Notice tone="warn">
            <p>
              Already in your list:{' '}
              {duplicates.map((d) => `${d.term} (${d.status.toLowerCase()})`).join(', ')}.
            </p>
            <label className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowDuplicate}
                onChange={(e) => setAllowDuplicate(e.target.checked)}
              />
              Add it anyway
            </label>
          </Notice>
        )}
      </WordForm>
      {create.isError &&
        !(
          create.error instanceof ApiRequestError &&
          create.error.code === ERROR_CODES.DUPLICATE_TERM
        ) && <Notice tone="error">{errorMessage(create.error)}</Notice>}
    </div>
  );
}

function BulkWords() {
  const [text, setText] = useState('');
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [result, setResult] = useState<BulkCreateResponse | null>(null);
  const bulk = useBulkCreate();
  const parsed = useMemo(() => parseBulkLines(text), [text]);

  const submit = () => {
    if (parsed.words.length === 0) return;
    bulk.mutate(
      { words: parsed.words, allowDuplicates },
      {
        onSuccess: (res) => {
          setResult(res);
          setText('');
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      <p className="text-base text-stone-500">
        One word per line:{' '}
        <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-sm dark:bg-stone-800">
          term | definition | example
        </code>
        . Add up to two more examples with extra <code>|</code>.
      </p>
      <TextArea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setResult(null);
        }}
        className="min-h-56 font-mono text-base"
        placeholder={
          'meticulous | showing great attention to detail | She kept meticulous records.\nwary | cautious about possible danger | Be wary of strangers.'
        }
        aria-label="Words to add"
        spellCheck={false}
      />
      {text.trim() !== '' && (
        <p className="text-base text-stone-500">
          {plural(parsed.words.length, 'word')} ready
          {parsed.errors.length > 0 && `, ${plural(parsed.errors.length, 'line')} with problems`}
        </p>
      )}
      {parsed.errors.length > 0 && (
        <Notice tone="warn">
          <ul className="space-y-1">
            {parsed.errors.slice(0, 8).map((e) => (
              <li key={e.line}>
                Line {e.line}: {e.message}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      <label className="flex items-center gap-2 text-base">
        <input
          type="checkbox"
          checked={allowDuplicates}
          onChange={(e) => setAllowDuplicates(e.target.checked)}
        />
        Also add words that are already in my list
      </label>
      <Button block disabled={parsed.words.length === 0 || bulk.isPending} onClick={submit}>
        {bulk.isPending ? 'Adding…' : `Add ${plural(parsed.words.length, 'word')}`}
      </Button>
      {result && (
        <Notice tone="success">
          Added {plural(result.created, 'word')}. Queue: {result.queueSize}.
          {result.skippedDuplicates.length > 0 &&
            ` Skipped duplicates: ${result.skippedDuplicates.join(', ')}.`}
        </Notice>
      )}
      {bulk.isError && <Notice tone="error">{errorMessage(bulk.error)}</Notice>}
    </div>
  );
}
