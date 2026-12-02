import type { WordCard } from '@lexi/shared';
import { SpeakButton } from './SpeakButton';

/** Term (optional), definition, examples and notes of a word. */
export function WordDetails({ word, showTerm = true }: { word: WordCard; showTerm?: boolean }) {
  return (
    <div className="space-y-4">
      {showTerm && <TermHeading word={word} />}
      <p className="text-xl leading-relaxed">{word.definition}</p>
      <ul className="space-y-2">
        {word.examples.map((example) => (
          <li
            key={example}
            className="flex items-start gap-1 font-serif text-lg italic text-stone-600 dark:text-stone-400"
          >
            <span className="flex-1 pt-1">“{example}”</span>
            <SpeakButton text={example} label="Read example" />
          </li>
        ))}
      </ul>
      {word.notes && <p className="text-base text-stone-500">{word.notes}</p>}
    </div>
  );
}

export function TermHeading({
  word,
  size = 'lg',
}: {
  word: Pick<WordCard, 'term' | 'partOfSpeech'>;
  size?: 'lg' | 'xl';
}) {
  return (
    <div className="flex items-center gap-2">
      <h2
        className={
          size === 'xl'
            ? 'font-serif text-5xl font-medium tracking-tight'
            : 'font-serif text-3xl font-medium'
        }
      >
        {word.term}
      </h2>
      <SpeakButton text={word.term} />
      {word.partOfSpeech && <span className="text-base text-stone-500">{word.partOfSpeech}</span>}
    </div>
  );
}
