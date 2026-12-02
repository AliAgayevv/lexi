import { useState } from 'react';
import {
  BULK_FORMAT,
  ERROR_CODES,
  findDuplicateTerms,
  normalizeTerm,
  parseBulkLines,
  type BulkCreateResponse,
  type BulkParseResult,
  type DuplicateCheckResponse,
  type WordInput,
} from '@lexi/shared';
import { ApiRequestError, errorMessage } from '../api/http';
import {
  checkBulkDuplicates,
  checkDuplicates,
  useBulkCreate,
  useCreateWord,
  useWords,
} from '../api/queries';
import { WordForm } from '../components/WordForm';
import {
  Button,
  Checkbox,
  FeedbackBanner,
  Field,
  PageHeader,
  SegmentedControl,
  TextArea,
  cx,
} from '../components/ui';
import { plural } from '../lib/format';

const MODES = [
  { value: 'single', label: 'Single' },
  { value: 'bulk', label: 'Bulk paste' },
] as const;

export function AddWords() {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const words = useWords({ status: 'QUEUED' });
  const queued = words.data?.counts.queued;

  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-4">
      <PageHeader
        title="Add words"
        meta={queued === undefined ? undefined : `${queued} in queue`}
      />
      <SegmentedControl label="Add mode" options={MODES} value={mode} onChange={setMode} />
      {mode === 'single' ? <SingleWord /> : <BulkWords />}
    </main>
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

  const isDuplicateError =
    create.error instanceof ApiRequestError && create.error.code === ERROR_CODES.DUPLICATE_TERM;

  return (
    <div className="flex flex-col gap-3.5">
      {added && <FeedbackBanner tone="good">“{added}” is in your queue.</FeedbackBanner>}
      <WordForm
        key={formKey}
        submitLabel="Add to queue"
        busy={create.isPending}
        onSubmit={submit}
        onTermBlur={onTermBlur}
      >
        {duplicates.length > 0 && (
          <FeedbackBanner tone="hard">
            <p className="m-0">
              Already in your list:{' '}
              {duplicates.map((d) => `${d.term} (${d.status.toLowerCase()})`).join(', ')}.
            </p>
            <Checkbox checked={allowDuplicate} onChange={setAllowDuplicate}>
              Add it anyway
            </Checkbox>
          </FeedbackBanner>
        )}
      </WordForm>
      {create.isError && !isDuplicateError && (
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(create.error)}
        </FeedbackBanner>
      )}
    </div>
  );
}

interface Preview extends BulkParseResult {
  /** Terms (as typed) that already exist or repeat within the paste. */
  duplicates: Set<string>;
  existing: Set<string>;
}

/** Paste → "Preview & add" (duplicates flagged before saving) → "Add N words". */
function BulkWords() {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [result, setResult] = useState<BulkCreateResponse | null>(null);
  const bulk = useBulkCreate();

  const showPreview = async () => {
    const parsed = parseBulkLines(text);
    setResult(null);
    setCheckError(null);
    if (parsed.words.length === 0) {
      setPreview({ ...parsed, duplicates: new Set(), existing: new Set() });
      return;
    }
    setChecking(true);
    try {
      const terms = parsed.words.map((w) => w.term);
      const res = await checkBulkDuplicates(terms);
      const existing = new Set(res.duplicates.map((d) => normalizeTerm(d.term)));
      setPreview({
        ...parsed,
        existing,
        duplicates: new Set(findDuplicateTerms(terms, existing)),
      });
      setAllowDuplicates(false);
    } catch (err) {
      setCheckError(errorMessage(err));
    } finally {
      setChecking(false);
    }
  };

  if (preview && preview.words.length > 0) {
    const toAdd = allowDuplicates
      ? preview.words
      : preview.words.filter((w) => !preview.duplicates.has(w.term));
    const add = () =>
      bulk.mutate(
        { words: toAdd, allowDuplicates },
        {
          onSuccess: (res) => {
            setResult(res);
            setPreview(null);
            setText('');
          },
        },
      );
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm font-medium text-text-2">
          {plural(preview.words.length, 'word')} ready
          {preview.duplicates.size > 0 && ` · ${plural(preview.duplicates.size, 'duplicate')}`}
        </p>
        <ul className="m-0 list-none overflow-hidden rounded-2xl border border-border bg-surface p-0">
          {preview.words.map((w, i) => {
            const dup = preview.duplicates.has(w.term);
            return (
              <li
                key={`${w.term}:${i}`}
                className={cx(
                  'flex items-center gap-3 px-4 py-2.5',
                  i > 0 && 'border-t border-border',
                )}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-base font-semibold">{w.term}</span>
                  <span className="truncate text-[13px] text-muted">
                    {w.definition}
                    {w.translation && ` · ${w.translation}`}
                  </span>
                </div>
                {dup && (
                  <span className="shrink-0 rounded-full bg-hard-bg px-2 py-0.5 text-xs font-semibold text-hard">
                    {preview.existing.has(normalizeTerm(w.term)) ? 'Already added' : 'Repeated'}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <ParseErrors errors={preview.errors} />
        {preview.duplicates.size > 0 && (
          <Checkbox checked={allowDuplicates} onChange={setAllowDuplicates}>
            Also add the {plural(preview.duplicates.size, 'duplicate')}
          </Checkbox>
        )}
        {bulk.isError && (
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(bulk.error)}
          </FeedbackBanner>
        )}
        <div className="flex gap-2.5">
          <Button variant="secondary" size="md" className="flex-1" onClick={() => setPreview(null)}>
            Edit
          </Button>
          <Button
            size="md"
            className="flex-2"
            disabled={toAdd.length === 0 || bulk.isPending}
            onClick={add}
          >
            {bulk.isPending ? 'Adding…' : `Add ${plural(toAdd.length, 'word')}`}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {result && (
        <FeedbackBanner tone="good">
          Added {plural(result.created, 'word')}. Queue: {result.queueSize}.
          {result.skippedDuplicates.length > 0 &&
            ` Skipped duplicates: ${result.skippedDuplicates.join(', ')}.`}
        </FeedbackBanner>
      )}
      <Field
        gap="gap-2.5"
        label={
          <>
            One word per line: <span className="font-mono text-[13px]">{BULK_FORMAT}</span>
          </>
        }
        hint="Duplicates are flagged before anything is saved."
      >
        {(id) => (
          <TextArea
            id={id}
            rows={9}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setResult(null);
              setPreview(null);
            }}
            spellCheck={false}
            mono
            placeholder={
              'frugal | careful with money | He lives a frugal life. | tutumlu\ndeter | to discourage from acting | High prices deter buyers.'
            }
          />
        )}
      </Field>
      {preview && <ParseErrors errors={preview.errors} />}
      {checkError && (
        <FeedbackBanner tone="wrong" alert>
          {checkError}
        </FeedbackBanner>
      )}
      <Button
        size="md"
        disabled={text.trim() === '' || checking}
        onClick={() => void showPreview()}
      >
        {checking ? 'Checking…' : 'Preview & add'}
      </Button>
    </div>
  );
}

function ParseErrors({ errors }: { errors: BulkParseResult['errors'] }) {
  if (errors.length === 0) return null;
  return (
    <FeedbackBanner tone="hard">
      <p className="m-0 font-semibold">{plural(errors.length, 'line')} skipped</p>
      <ul className="m-0 list-none p-0">
        {errors.slice(0, 8).map((e) => (
          <li key={e.line}>
            Line {e.line}: {e.message}
          </li>
        ))}
      </ul>
    </FeedbackBanner>
  );
}
