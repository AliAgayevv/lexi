import { useState } from 'react';
import {
  BULK_FORMAT,
  ERROR_CODES,
  SUGGEST_MAX_TERMS,
  findDuplicateTerms,
  normalizeTerm,
  parseBulkLines,
  type BulkCreateResponse,
  type BulkParseError,
  type DefinitionSource,
  type DuplicateCheckResponse,
  type WordInput,
  type WordSuggestResult,
} from '@lexi/shared';
import { useQueryClient } from '@tanstack/react-query';
import { ApiRequestError, errorMessage } from '../api/http';
import {
  checkBulkDuplicates,
  checkDuplicates,
  keys,
  setWordGroup,
  suggestWords,
  useBulkCreate,
  useCreateWord,
  useSettings,
  useWords,
} from '../api/queries';
import { MetAgain } from '../components/MetAgain';
import { SourceTag } from '../components/SourceTag';
import { WordForm, type GroupLink } from '../components/WordForm';
import {
  Button,
  Checkbox,
  FeedbackBanner,
  Field,
  PageHeader,
  SegmentedControl,
  TextArea,
  TextInput,
  cx,
} from '../components/ui';
import { useNativeLanguage } from '../hooks/useNativeLanguage';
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
  const qc = useQueryClient();
  const [formKey, setFormKey] = useState(0);
  const [duplicates, setDuplicates] = useState<DuplicateCheckResponse['duplicates']>([]);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [added, setAdded] = useState<string | null>(null);

  const lookupDuplicates = async (term: string) => {
    if (term.trim() === '') {
      setDuplicates([]);
      return false;
    }
    try {
      const r = await checkDuplicates(term.trim());
      setDuplicates(r.duplicates);
      return r.duplicates.length > 0;
    } catch {
      setDuplicates([]);
      return false;
    }
  };

  const submit = (input: WordInput, groupLinks: GroupLink[]) => {
    setAdded(null);
    create.mutate(
      { ...input, allowDuplicate },
      {
        onSuccess: async (res) => {
          // "Add to group" on a word that had no group yet puts it in the new group too.
          await Promise.allSettled(groupLinks.map((l) => setWordGroup(l.id, l.group)));
          if (groupLinks.length > 0) void qc.invalidateQueries({ queryKey: keys.allWords });
          setAdded(res.word.term);
          setDuplicates([]);
          setAllowDuplicate(false);
          setFormKey((k) => k + 1);
        },
        onError: (err) => {
          if (err instanceof ApiRequestError && err.code === ERROR_CODES.DUPLICATE_TERM) {
            void lookupDuplicates(input.term);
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
        onTermBlur={(term) => void lookupDuplicates(term)}
        suggest={{ isDuplicate: lookupDuplicates }}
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
            {duplicates[0] && (
              <div className="mt-2">
                <MetAgain
                  key={duplicates[0].id}
                  wordId={duplicates[0].id}
                  term={duplicates[0].term}
                />
              </div>
            )}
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

/** One line of a bulk paste in the preview. */
interface Row {
  key: string;
  line: number;
  term: string;
  definition: string;
  example: string;
  translation: string;
  sourceTitle: string | null;
  phonetic: string | null;
  audioUrl: string | null;
  /** Type, collocations, L1 note and origin from "Fill missing". */
  extras: Partial<WordInput>;
  /** Set when "Fill missing" filled this row; the row is then editable. */
  suggested: { source: WordSuggestResult['source']; definition: string } | null;
  /** The suggestion found nothing for this term (typo?). */
  notFound: boolean;
  duplicate: 'existing' | 'repeated' | null;
}

const isComplete = (r: Row) => r.definition.trim() !== '' && r.example.trim() !== '';

function toInput(r: Row): WordInput {
  const definitionSource: DefinitionSource =
    r.suggested && r.definition === r.suggested.definition ? r.suggested.source : 'MANUAL';
  return {
    term: r.term,
    definition: r.definition.trim(),
    examples: [r.example.trim()],
    translation: r.translation,
    ...r.extras,
    ...(r.sourceTitle ? { sourceTitle: r.sourceTitle, sourceType: 'OTHER' as const } : {}),
    ...(r.phonetic ? { phonetic: r.phonetic } : {}),
    ...(r.audioUrl ? { audioUrl: r.audioUrl } : {}),
    definitionSource,
  };
}

/**
 * Paste → "Preview & add" (duplicates flagged before saving) → optional "Fill missing"
 * for lines with just a term (AI, 10 terms per call) → edit → "Add N words".
 * Nothing is saved until the user confirms.
 */
function BulkWords() {
  const settings = useSettings();
  const lang = useNativeLanguage();
  const canFill = settings.data?.aiConfigured === true;
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [parseErrors, setParseErrors] = useState<BulkParseError[]>([]);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [filling, setFilling] = useState(false);
  const [fillNote, setFillNote] = useState<string | null>(null);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [result, setResult] = useState<BulkCreateResponse | null>(null);
  const bulk = useBulkCreate();

  const showPreview = async () => {
    const parsed = parseBulkLines(text);
    setResult(null);
    setCheckError(null);
    setFillNote(null);
    setParseErrors(parsed.errors);
    const base = [
      ...parsed.words.map((w) => ({
        line: w.line,
        term: w.term,
        definition: w.definition,
        example: w.examples[0] ?? '',
        translation: w.translation ?? '',
        sourceTitle: w.sourceTitle,
      })),
      ...parsed.incomplete.map((w) => ({
        line: w.line,
        term: w.term,
        definition: w.definition ?? '',
        example: w.example ?? '',
        translation: w.translation ?? '',
        sourceTitle: w.sourceTitle,
      })),
    ];
    base.sort((a, b) => a.line - b.line);
    if (base.length === 0) {
      setRows([]);
      return;
    }
    setChecking(true);
    try {
      const terms = base.map((r) => r.term);
      const res = await checkBulkDuplicates(terms);
      const existing = new Set(res.duplicates.map((d) => normalizeTerm(d.term)));
      const dupes = new Set(findDuplicateTerms(terms, existing));
      setRows(
        base.map((r, i) => ({
          ...r,
          key: `${i}:${r.term}`,
          phonetic: null,
          extras: {},
          audioUrl: null,
          suggested: null,
          notFound: false,
          duplicate: dupes.has(r.term)
            ? existing.has(normalizeTerm(r.term))
              ? 'existing'
              : 'repeated'
            : null,
        })),
      );
      setAllowDuplicates(false);
    } catch (err) {
      setCheckError(errorMessage(err));
    } finally {
      setChecking(false);
    }
  };

  const fillMissing = async () => {
    if (!rows) return;
    // Duplicates are checked first: they are never sent to the AI.
    const targets = rows.filter((r) => !isComplete(r) && !r.duplicate && !r.notFound);
    setFilling(true);
    setFillNote(null);
    const updates = new Map<string, Partial<Row>>();
    try {
      for (let i = 0; i < targets.length; i += SUGGEST_MAX_TERMS) {
        let batch = targets.slice(i, i + SUGGEST_MAX_TERMS);
        let response;
        try {
          response = await suggestWords(batch.map((r) => r.term));
        } catch (err) {
          const remaining = limitRemaining(err);
          if (remaining === null) throw err;
          if (remaining > 0) {
            batch = batch.slice(0, remaining);
            response = await suggestWords(batch.map((r) => r.term));
          }
          if (response) collect(batch, response.results, updates);
          const left = targets.length - i - batch.length;
          setFillNote(
            `Today's suggestion limit is reached${left > 0 ? ` — ${plural(left, 'line')} still need a definition and example` : ''}.`,
          );
          break;
        }
        collect(batch, response.results, updates);
      }
    } catch (err) {
      setFillNote(errorMessage(err));
    } finally {
      setRows((current) => current?.map((r) => ({ ...r, ...updates.get(r.key) })) ?? null);
      setFilling(false);
    }
  };

  const editRow = (key: string, patch: Partial<Row>) =>
    setRows((current) => current?.map((r) => (r.key === key ? { ...r, ...patch } : r)) ?? null);

  if (rows && rows.length > 0) {
    const complete = rows.filter(isComplete);
    const toAdd = complete.filter((r) => allowDuplicates || !r.duplicate);
    const toFill = rows.filter((r) => !isComplete(r) && !r.duplicate && !r.notFound);
    const duplicates = rows.filter((r) => r.duplicate).length;
    const add = () =>
      bulk.mutate(
        { words: toAdd.map(toInput), allowDuplicates },
        {
          onSuccess: (res) => {
            setResult(res);
            setRows(null);
            setText('');
          },
        },
      );
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm font-medium text-text-2">
          {plural(complete.length, 'word')} ready
          {toFill.length > 0 && ` · ${toFill.length} to fill`}
          {duplicates > 0 && ` · ${plural(duplicates, 'duplicate')}`}
        </p>
        {toFill.length > 0 && canFill && (
          <Button
            variant="secondary"
            size="md"
            disabled={filling}
            aria-busy={filling}
            onClick={() => void fillMissing()}
          >
            {filling ? 'Filling…' : `Fill missing (${toFill.length})`}
          </Button>
        )}
        {fillNote && <FeedbackBanner tone="hard">{fillNote}</FeedbackBanner>}
        <ul className="m-0 list-none overflow-hidden rounded-2xl border border-border bg-surface p-0">
          {rows.map((r, i) => (
            <PreviewRow
              key={r.key}
              row={r}
              first={i === 0}
              lang={lang}
              onEdit={(patch) => editRow(r.key, patch)}
            />
          ))}
        </ul>
        <ParseErrors errors={parseErrors} />
        {duplicates > 0 && (
          <Checkbox checked={allowDuplicates} onChange={setAllowDuplicates}>
            Also add the {plural(duplicates, 'duplicate')}
          </Checkbox>
        )}
        {bulk.isError && (
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(bulk.error)}
          </FeedbackBanner>
        )}
        <div className="flex gap-2.5">
          <Button variant="secondary" size="md" className="flex-1" onClick={() => setRows(null)}>
            Edit
          </Button>
          <Button
            size="md"
            className="flex-2"
            disabled={toAdd.length === 0 || bulk.isPending || filling}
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
        hint={
          canFill
            ? 'Duplicates are flagged before anything is saved. Lines with just a word can be filled by AI.'
            : 'Duplicates are flagged before anything is saved.'
        }
      >
        {(id) => (
          <TextArea
            id={id}
            rows={9}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setResult(null);
              setRows(null);
            }}
            spellCheck={false}
            mono
            placeholder={
              'frugal | careful with money | He lives a frugal life. | tutumlu\ndeter | to discourage from acting | High prices deter buyers.\nlather'
            }
          />
        )}
      </Field>
      {rows && <ParseErrors errors={parseErrors} />}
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

/** remainingToday from a 429 SUGGEST_LIMIT error, else null. */
function limitRemaining(err: unknown): number | null {
  if (!(err instanceof ApiRequestError) || err.code !== ERROR_CODES.SUGGEST_LIMIT) return null;
  const details = err.details as { remainingToday?: unknown } | undefined;
  return typeof details?.remainingToday === 'number' ? details.remainingToday : 0;
}

/** Merges suggestions into the rows of a batch; fields the user pasted are kept. */
function collect(batch: Row[], results: WordSuggestResult[], updates: Map<string, Partial<Row>>) {
  batch.forEach((row, i) => {
    const res = results[i];
    const s = res?.suggestion;
    if (!res || !s || !s.found) {
      updates.set(row.key, { notFound: true });
      return;
    }
    const definition = row.definition || s.definition;
    updates.set(row.key, {
      definition,
      example: row.example || (s.examples[0] ?? ''),
      translation: row.translation || (s.translation ?? ''),
      extras: {
        entryType: s.entryType,
        collocations: s.collocations,
        l1Mismatch: s.l1Mismatch,
        collocationNote: s.collocationNote,
        origin: s.origin,
      },
      phonetic: res.phonetic,
      audioUrl: res.audioUrl,
      suggested: { source: res.source, definition: s.definition },
    });
  });
}

function PreviewRow({
  row,
  first,
  lang,
  onEdit,
}: {
  row: Row;
  first: boolean;
  lang: string;
  onEdit: (patch: Partial<Row>) => void;
}) {
  const complete = isComplete(row);
  return (
    <li className={cx('flex flex-col gap-2 px-4 py-2.5', !first && 'border-t border-border')}>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-base font-semibold">{row.term}</span>
          {!row.suggested && complete && (
            <span className="truncate text-[13px] text-muted">
              {row.definition}
              {row.translation && ` · ${row.translation}`}
              {row.sourceTitle && ` · ${row.sourceTitle}`}
            </span>
          )}
          {row.suggested && <SourceTag source={row.suggested.source} />}
        </div>
        {row.duplicate && (
          <Pill>{row.duplicate === 'existing' ? 'Already added' : 'Repeated'}</Pill>
        )}
        {!row.duplicate && !complete && (
          <Pill>{row.notFound ? 'No suggestion' : 'Needs definition'}</Pill>
        )}
      </div>
      {row.suggested && (
        <div className="flex flex-col gap-2">
          <TextArea
            rows={2}
            aria-label={`Definition of ${row.term}`}
            value={row.definition}
            onChange={(e) => onEdit({ definition: e.target.value })}
          />
          <TextInput
            size="sm"
            aria-label={`Example for ${row.term}`}
            value={row.example}
            onChange={(e) => onEdit({ example: e.target.value })}
          />
          <TextInput
            size="sm"
            lang={lang}
            aria-label={`Meaning of ${row.term} (${lang.toUpperCase()})`}
            placeholder={`${lang.toUpperCase()} meaning (optional)`}
            maxLength={60}
            value={row.translation}
            onChange={(e) => onEdit({ translation: e.target.value })}
          />
        </div>
      )}
    </li>
  );
}

function Pill({ children }: { children: string }) {
  return (
    <span className="shrink-0 rounded-full bg-hard-bg px-2 py-0.5 text-xs font-semibold text-hard">
      {children}
    </span>
  );
}

function ParseErrors({ errors }: { errors: BulkParseError[] }) {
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
