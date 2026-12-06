import { LoaderCircle, Sparkles, X } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import {
  FREQUENCY_HINT,
  TRANSLATION_MAX,
  WordInputSchema,
  type DefinitionSource,
  type SimilarWord,
  type WordInput,
  type WordSuggestResult,
} from '@lexi/shared';
import { errorMessage } from '../api/http';
import { suggestWords, useSettings } from '../api/queries';
import { useFrequencyBand } from '../hooks/useFrequencyBand';
import { useNativeLanguage } from '../hooks/useNativeLanguage';
import { SimilarPrompt } from './SimilarPrompt';
import { SourceTag } from './SourceTag';
import {
  Button,
  FeedbackBanner,
  Field,
  FieldLabel,
  FrequencyPill,
  IconButton,
  Select,
  TextArea,
  TextButton,
  TextInput,
  languageName,
} from './ui';

export interface WordFormValues {
  term: string;
  definition: string;
  examples: string[];
  partOfSpeech: string;
  notes: string;
  confusableGroup: string;
  translation: string;
  /** Kept from a suggestion (dictionary), saved with the word; not editable here. */
  phonetic?: string | null;
  audioUrl?: string | null;
  definitionSource?: DefinitionSource;
}

export const emptyWordForm: WordFormValues = {
  term: '',
  definition: '',
  examples: [''],
  partOfSpeech: '',
  notes: '',
  confusableGroup: '',
  translation: '',
};

/** An existing word to put into the new word's similar-word group once it is saved. */
export interface GroupLink {
  id: string;
  group: string;
}

const PARTS_OF_SPEECH = ['adjective', 'noun', 'verb', 'adverb', 'phrase'] as const;
const MAX_EXAMPLES = 3;

/** What a suggestion put into each field; a field still equal to it counts as untouched. */
interface Filled {
  definition?: string;
  translation?: string;
  partOfSpeech?: string;
  notes?: string;
  examples: string[];
}

interface Applied {
  result: WordSuggestResult;
  filled: Filled;
  /** A dictionary sense picked from "Other meanings". */
  pickedSense: string | null;
}

interface Props {
  initial?: WordFormValues;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (input: WordInput, groupLinks: GroupLink[]) => void;
  /** Called when the term field loses focus (for the duplicate check). */
  onTermBlur?: (term: string) => void;
  /**
   * Shows "Suggest" (when AI is on). Called first with the term: resolve true if it is
   * already in the list, and the AI is not asked unless the user insists.
   */
  suggest?: { isDuplicate: (term: string) => Promise<boolean> };
  /** Rendered above the submit button (e.g. the duplicate warning). */
  children?: ReactNode;
}

const untouched = (current: string, filled: string | undefined) =>
  current.trim() === '' || (filled !== undefined && current === filled);

/** The add / edit form. Validates with the shared zod schema before submitting. Never saves by itself. */
export function WordForm({
  initial = emptyWordForm,
  submitLabel,
  busy,
  onSubmit,
  onTermBlur,
  suggest,
  children,
}: Props) {
  const [values, setValues] = useState<WordFormValues>(initial);
  const [showNote, setShowNote] = useState(initial.notes !== '');
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<Applied | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [duplicateTerm, setDuplicateTerm] = useState<string | null>(null);
  const [decided, setDecided] = useState<Record<string, 'added' | 'ignored'>>({});
  const [groupLinks, setGroupLinks] = useState<GroupLink[]>([]);
  const exampleId = useId();
  const lang = useNativeLanguage();
  const settings = useSettings();
  const canSuggest = suggest !== undefined && settings.data?.aiConfigured === true;
  const band = useFrequencyBand(values.term);

  const set = <K extends keyof WordFormValues>(key: K, value: WordFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  // Keep a part of speech that is not in the list (e.g. "phrasal verb").
  const posOptions: readonly string[] =
    values.partOfSpeech && !PARTS_OF_SPEECH.some((p) => p === values.partOfSpeech)
      ? [...PARTS_OF_SPEECH, values.partOfSpeech]
      : PARTS_OF_SPEECH;

  const apply = (result: WordSuggestResult) => {
    const s = result.suggestion;
    if (!s || !s.found) {
      setSuggestError(
        `No suggestion for “${result.term}”. Check the spelling, or fill it in yourself.`,
      );
      return;
    }
    const prev: Filled = applied?.filled ?? { examples: [] };
    const filled: Filled = { examples: [] };
    setValues((v) => {
      const next = { ...v };
      if (untouched(v.definition, prev.definition) || v.definition === applied?.pickedSense) {
        next.definition = filled.definition = s.definition;
      }
      if (s.partOfSpeech && untouched(v.partOfSpeech, prev.partOfSpeech)) {
        next.partOfSpeech = filled.partOfSpeech = s.partOfSpeech;
      }
      if (s.note && untouched(v.notes, prev.notes)) next.notes = filled.notes = s.note;
      if (s.translation && untouched(v.translation, prev.translation)) {
        next.translation = filled.translation = s.translation;
      }
      // Fill empty example rows (or ones the last suggestion wrote), adding rows as needed.
      const examples = [...v.examples];
      let k = 0;
      for (const example of s.examples) {
        while (k < examples.length && !untouched(examples[k] ?? '', prev.examples[k])) k++;
        if (k >= MAX_EXAMPLES) break;
        examples[k] = example;
        filled.examples[k] = example;
        k++;
      }
      next.examples = examples;
      next.phonetic = v.phonetic ?? result.phonetic;
      next.audioUrl = v.audioUrl ?? result.audioUrl;
      return next;
    });
    if (s.note) setShowNote(true);
    setApplied({ result, filled, pickedSense: null });
    setDecided({});
  };

  const runSuggest = async (skipDuplicateCheck = false) => {
    const term = values.term.trim();
    if (!suggest || term === '') return;
    setSuggestError(null);
    setSuggesting(true);
    try {
      if (!skipDuplicateCheck && (await suggest.isDuplicate(term))) {
        setDuplicateTerm(term);
        return;
      }
      setDuplicateTerm(null);
      const res = await suggestWords([term]);
      const result = res.results[0];
      if (result) apply(result);
    } catch (err) {
      setSuggestError(errorMessage(err));
    } finally {
      setSuggesting(false);
    }
  };

  const pickSense = (index: string) => {
    const sense = applied?.result.senses[Number(index)];
    if (!applied || !sense) return;
    setValues((v) => {
      const next = { ...v, definition: sense.definition };
      // An AI meaning may belong to the old sense: clear it, but never what the user typed.
      if (applied.filled.translation && v.translation === applied.filled.translation) {
        next.translation = '';
      }
      if (applied.filled.partOfSpeech && v.partOfSpeech === applied.filled.partOfSpeech) {
        next.partOfSpeech = sense.partOfSpeech;
      }
      return next;
    });
    setApplied({ ...applied, pickedSense: sense.definition });
  };

  const addToGroup = (similar: SimilarWord) => {
    const group = similar.confusableGroup ?? `${similar.term}/${values.term.trim()}`;
    set('confusableGroup', group);
    if (!similar.confusableGroup) setGroupLinks((links) => [...links, { id: similar.id, group }]);
    setDecided((d) => ({ ...d, [similar.id]: 'added' }));
  };

  const definitionFromSuggestion =
    applied !== null &&
    values.definition !== '' &&
    (values.definition === applied.filled.definition || values.definition === applied.pickedSense);
  const translationFromSuggestion =
    applied !== null &&
    applied.filled.translation !== undefined &&
    values.translation === applied.filled.translation &&
    values.translation !== '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: WordInput = {
      term: values.term,
      definition: values.definition,
      examples: values.examples.map((x) => x.trim()).filter(Boolean),
      partOfSpeech: values.partOfSpeech,
      notes: values.notes,
      confusableGroup: values.confusableGroup,
      translation: values.translation,
      ...(values.phonetic ? { phonetic: values.phonetic } : {}),
      ...(values.audioUrl ? { audioUrl: values.audioUrl } : {}),
      // A definition still as suggested keeps its source; anything else typed is manual.
      ...(applied
        ? { definitionSource: definitionFromSuggestion ? applied.result.source : 'MANUAL' }
        : {}),
    };
    const parsed = WordInputSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }
    setError(null);
    const group = values.confusableGroup.trim();
    onSubmit(
      input,
      groupLinks.filter((l) => l.group === group),
    );
  };

  const pendingSimilar = (applied?.result.similar ?? []).filter((s) => !decided[s.id]);
  const senses = applied?.result.senses ?? [];

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      <Field label="Word">
        {(id) => (
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <TextInput
                id={id}
                value={values.term}
                onChange={(e) => set('term', e.target.value)}
                onBlur={(e) => onTermBlur?.(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="e.g. ubiquitous"
              />
            </div>
            {canSuggest && (
              <Button
                variant="secondary"
                size="sm"
                disabled={values.term.trim() === '' || suggesting}
                onClick={() => void runSuggest()}
                aria-busy={suggesting}
              >
                {suggesting ? (
                  <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={18} strokeWidth={1.8} aria-hidden="true" />
                )}
                {suggesting ? 'Suggesting…' : 'Suggest'}
              </Button>
            )}
          </div>
        )}
      </Field>
      {band && (
        <p className="-mt-2 mb-0 flex items-center gap-2 text-[13px] text-muted">
          <FrequencyPill band={band} />
          {FREQUENCY_HINT}
        </p>
      )}
      {duplicateTerm && (
        <FeedbackBanner
          tone="hard"
          action={
            <TextButton onClick={() => void runSuggest(true)} className="text-hard">
              Suggest anyway
            </TextButton>
          }
        >
          “{duplicateTerm}” is already in your list.
        </FeedbackBanner>
      )}
      {suggestError && (
        <FeedbackBanner tone="wrong" alert>
          {suggestError}
        </FeedbackBanner>
      )}

      <Field
        label="Definition (English)"
        hint={
          definitionFromSuggestion && applied ? (
            <SourceTag source={applied.result.source}>
              {applied.pickedSense === null ? applied.result.suggestion?.senseNote : null}
            </SourceTag>
          ) : undefined
        }
      >
        {(id) => (
          <TextArea
            id={id}
            rows={2}
            value={values.definition}
            onChange={(e) => set('definition', e.target.value)}
            placeholder="e.g. present or found everywhere"
          />
        )}
      </Field>
      {senses.length > 1 && (
        <Field label="Other meanings">
          {(id) => (
            <Select id={id} value="" onChange={(e) => pickSense(e.target.value)}>
              <option value="">Pick another dictionary sense…</option>
              {senses.map((s, i) => (
                <option key={i} value={i}>
                  ({s.partOfSpeech}){' '}
                  {s.definition.length > 90 ? `${s.definition.slice(0, 89)}…` : s.definition}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field
        label={`${languageName(lang)} meaning (optional)`}
        hint={
          translationFromSuggestion && applied ? (
            <SourceTag source={applied.result.source} />
          ) : undefined
        }
      >
        {(id) => (
          <TextInput
            id={id}
            lang={lang}
            value={values.translation}
            onChange={(e) => set('translation', e.target.value)}
            maxLength={TRANSLATION_MAX}
            placeholder={lang === 'tr' ? 'e.g. her yerde olan' : undefined}
          />
        )}
      </Field>

      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={`${exampleId}-0`}>Example sentence</FieldLabel>
        {values.examples.map((example, i) => (
          <div key={i} className="flex items-center gap-2">
            <TextInput
              id={`${exampleId}-${i}`}
              value={example}
              aria-label={i === 0 ? undefined : `Example ${i + 1}`}
              onChange={(e) =>
                set(
                  'examples',
                  values.examples.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
              placeholder={
                i === 0 ? 'e.g. Phones are ubiquitous in daily life.' : 'Another example'
              }
            />
            {/* Every row gets the button once there are two, so the fields line up. */}
            {values.examples.length > 1 && (
              <IconButton
                label={`Remove example ${i + 1}`}
                onClick={() =>
                  set(
                    'examples',
                    values.examples.filter((_, j) => j !== i),
                  )
                }
              >
                <X size={18} strokeWidth={1.8} aria-hidden="true" />
              </IconButton>
            )}
          </div>
        ))}
        {values.examples.length < MAX_EXAMPLES && (
          <TextButton onClick={() => set('examples', [...values.examples, ''])}>
            + Add another example
          </TextButton>
        )}
      </div>

      {showNote ? (
        <Field label="Note">
          {(id) => (
            <TextArea
              id={id}
              rows={2}
              value={values.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="e.g. often in “candid feedback”"
            />
          )}
        </Field>
      ) : (
        <TextButton className="-mt-2" onClick={() => setShowNote(true)}>
          + Add a note
        </TextButton>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Part of speech">
          {(id) => (
            <Select
              id={id}
              value={values.partOfSpeech}
              onChange={(e) => set('partOfSpeech', e.target.value)}
            >
              <option value="">—</option>
              {posOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Similar-word group">
          {(id) => (
            <TextInput
              id={id}
              value={values.confusableGroup}
              onChange={(e) => set('confusableGroup', e.target.value)}
              autoCapitalize="none"
              placeholder="optional"
              size="sm"
            />
          )}
        </Field>
      </div>
      <p className="-mt-1 mb-0 text-[13px] leading-[1.45] text-muted">
        Words in the same group are never introduced on the same day.
      </p>
      {pendingSimilar.map((s) => (
        <SimilarPrompt
          key={s.id}
          similar={s}
          onAdd={() => addToGroup(s)}
          onIgnore={() => setDecided((d) => ({ ...d, [s.id]: 'ignored' }))}
        />
      ))}

      {children}
      {error && (
        <FeedbackBanner tone="wrong" alert>
          {error}
        </FeedbackBanner>
      )}
      <Button type="submit" size="md" disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </Button>
    </form>
  );
}
