import { X } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { TRANSLATION_MAX, WordInputSchema, type WordInput } from '@lexi/shared';
import { useNativeLanguage } from '../hooks/useNativeLanguage';
import {
  Button,
  FeedbackBanner,
  Field,
  FieldLabel,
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

const PARTS_OF_SPEECH = ['adjective', 'noun', 'verb', 'adverb', 'phrase'] as const;
const MAX_EXAMPLES = 3;

interface Props {
  initial?: WordFormValues;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (input: WordInput) => void;
  /** Called when the term field loses focus (for the duplicate check). */
  onTermBlur?: (term: string) => void;
  /** Rendered above the submit button (e.g. the duplicate warning). */
  children?: ReactNode;
}

/** The add / edit form. Validates with the shared zod schema before submitting. */
export function WordForm({
  initial = emptyWordForm,
  submitLabel,
  busy,
  onSubmit,
  onTermBlur,
  children,
}: Props) {
  const [values, setValues] = useState<WordFormValues>(initial);
  const [showNote, setShowNote] = useState(initial.notes !== '');
  const [error, setError] = useState<string | null>(null);
  const exampleId = useId();
  const lang = useNativeLanguage();
  const set = <K extends keyof WordFormValues>(key: K, value: WordFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  // Keep a stored part of speech that is not in the list (e.g. "phrasal verb").
  const posOptions: readonly string[] =
    initial.partOfSpeech && !PARTS_OF_SPEECH.some((p) => p === initial.partOfSpeech)
      ? [...PARTS_OF_SPEECH, initial.partOfSpeech]
      : PARTS_OF_SPEECH;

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
    };
    const parsed = WordInputSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }
    setError(null);
    onSubmit(input);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      <Field label="Word">
        {(id) => (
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
        )}
      </Field>
      <Field label="Definition (English)">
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
      <Field label={`${languageName(lang)} meaning (optional)`}>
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
