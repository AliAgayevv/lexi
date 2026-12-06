import { HighlightedSentence } from './StudyCard';

/** The sentence where the word was met, in quote style, with "— Title" underneath. */
export function SourceQuote({
  sentence,
  title,
  term,
}: {
  sentence: string;
  title: string | null;
  term: string;
}) {
  return (
    <figure className="m-0 flex flex-col gap-1 border-l-2 border-border pl-3.5">
      <blockquote className="m-0 text-[15px] leading-normal text-text-2 italic">
        <HighlightedSentence sentence={sentence} term={term} />
      </blockquote>
      {title && <figcaption className="text-[13px] text-muted">— {title}</figcaption>}
    </figure>
  );
}
