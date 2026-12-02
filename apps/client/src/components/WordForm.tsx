import { useState, type FormEvent, type ReactNode } from 'react';
import { WordInputSchema, type WordInput } from '@lexi/shared';
import { Button, Field, TextArea, TextInput } from './ui';

export interface WordFormValues {
  term: string;
  definition: string;
  examples: string[];
  partOfSpeech: string;
  notes: string;
  confusableGroup: string;
}

export const emptyWordForm: WordFormValues = {
  term: '',
  definition: '',
  examples: [''],
  partOfSpeech: '',
  notes: '',
  confusableGroup: '',
};

interface Props {
  initial?: WordFormValues;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (input: WordInput) => void;
  /** Called when the term field loses focus (for the duplicate check). */
  onTermBlur?: (term: string) => void;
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
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof WordFormValues>(key: K, value: WordFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: WordInput = {
      term: values.term,
      definition: values.definition,
      examples: values.examples.map((x) => x.trim()).filter(Boolean),
      partOfSpeech: values.partOfSpeech,
      notes: values.notes,
      confusableGroup: values.confusableGroup,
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
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label="Word">
        <TextInput
          value={values.term}
          onChange={(e) => set('term', e.target.value)}
          onBlur={(e) => onTermBlur?.(e.target.value)}
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="meticulous"
        />
      </Field>
      <Field label="Definition (in English)">
        <TextArea
          value={values.definition}
          onChange={(e) => set('definition', e.target.value)}
          className="min-h-20"
          placeholder="showing great attention to detail"
        />
      </Field>
      <div className="space-y-2">
        <span className="text-sm font-medium text-stone-600 dark:text-stone-400">
          Example sentences
        </span>
        {values.examples.map((example, i) => (
          <div key={i} className="flex gap-2">
            <TextInput
              value={example}
              aria-label={`Example ${i + 1}`}
              onChange={(e) =>
                set(
                  'examples',
                  values.examples.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
              placeholder={i === 0 ? 'She kept meticulous records.' : 'Another example (optional)'}
            />
            {values.examples.length > 1 && (
              <Button
                variant="ghost"
                aria-label={`Remove example ${i + 1}`}
                onClick={() =>
                  set(
                    'examples',
                    values.examples.filter((_, j) => j !== i),
                  )
                }
              >
                ×
              </Button>
            )}
          </div>
        ))}
        {values.examples.length < 3 && (
          <Button variant="ghost" onClick={() => set('examples', [...values.examples, ''])}>
            + Add example
          </Button>
        )}
      </div>
      <details
        className="group space-y-4"
        open={Boolean(initial.partOfSpeech || initial.notes || initial.confusableGroup)}
      >
        <summary className="cursor-pointer text-sm text-stone-500 select-none">
          More (part of speech, notes, confusable group)
        </summary>
        <div className="mt-4 space-y-5">
          <Field label="Part of speech">
            <TextInput
              value={values.partOfSpeech}
              onChange={(e) => set('partOfSpeech', e.target.value)}
              placeholder="adjective"
            />
          </Field>
          <Field label="Notes">
            <TextArea
              value={values.notes}
              onChange={(e) => set('notes', e.target.value)}
              className="min-h-20"
            />
          </Field>
          <Field
            label="Confusable group"
            hint="Words with the same group are never introduced on the same day, e.g. reluctant/hesitant."
          >
            <TextInput
              value={values.confusableGroup}
              onChange={(e) => set('confusableGroup', e.target.value)}
              placeholder="reluctant/hesitant"
            />
          </Field>
        </div>
      </details>
      {children}
      {error && (
        <p role="alert" className="text-base text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <Button type="submit" block disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </Button>
    </form>
  );
}
