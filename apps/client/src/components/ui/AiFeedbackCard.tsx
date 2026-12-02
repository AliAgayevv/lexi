import type { ReactNode } from 'react';
import type { SentenceFeedback, Verdict } from '@lexi/shared';
import { diffWords } from '../../lib/diffWords';
import { cx } from './cx';

const VERDICT: Record<Verdict, { label: string; className: string }> = {
  CORRECT: { label: 'Correct', className: 'bg-good-bg text-good' },
  MINOR_ISSUES: { label: 'Minor issues', className: 'bg-hard-bg text-hard' },
  INCORRECT: { label: 'Not quite', className: 'bg-again-bg text-again' },
};

/**
 * AI feedback: verdict pill, the corrected text with the fix highlighted, the
 * explanation, per-word notes (paragraphs), then a footer such as "Rated Hard · …".
 */
export function AiFeedbackCard({
  feedback,
  original,
  footer,
}: {
  feedback: SentenceFeedback;
  /** What the learner wrote; words the AI changed are highlighted. */
  original: string;
  footer: ReactNode;
}) {
  const verdict = VERDICT[feedback.verdict];
  const notes = feedback.perWord.filter((p) => p.note.trim() !== '');
  return (
    <section
      aria-label="AI feedback"
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-text-2">AI feedback</span>
        <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold', verdict.className)}>
          {verdict.label}
        </span>
      </div>
      <p className="m-0 text-base leading-[1.45]">
        {diffWords(original, feedback.correctedText).map((s, i) =>
          s.mark ? (
            <span key={i} className="rounded px-[3px] font-semibold text-good bg-good-bg">
              {s.text}
            </span>
          ) : (
            <span key={i}>{s.text}</span>
          ),
        )}
      </p>
      <p className="m-0 text-sm leading-normal text-muted">{feedback.explanation}</p>
      {notes.length > 1 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm leading-normal text-muted">
          {notes.map((p) => (
            <li key={p.term}>
              <strong className="font-semibold text-text-2">{p.term}</strong> — {p.note}
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-border pt-2.5 text-[13px] text-muted">{footer}</div>
    </section>
  );
}
