import type { ReactNode } from 'react';
import { highlightTerm } from '../../lib/highlightTerm';
import { cx } from './cx';
import { SpeakerButton } from './SpeakerButton';
import { TranslationRow } from './TranslationRow';

/** White study card: radius 20, padding 24, 16px gap (DESIGN §5). */
const SPACING = {
  default: 'gap-4 p-6',
  /** New word card: 18px between blocks. */
  roomy: 'gap-[18px] p-6',
  /** Quiz card: 22px padding, 14px gap. */
  compact: 'gap-3.5 p-5.5',
} as const;

export function StudyCard({
  children,
  label,
  spacing = 'default',
}: {
  children: ReactNode;
  /** Caps label at the top, e.g. "RECALL THE MEANING". */
  label?: string;
  spacing?: keyof typeof SPACING;
}) {
  return (
    <article
      className={cx(
        'flex flex-col rounded-[20px] border border-border bg-surface',
        SPACING[spacing],
      )}
    >
      {label && <CardLabel>{label}</CardLabel>}
      {children}
    </article>
  );
}

export function CardLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">{children}</span>
  );
}

const WORD_SIZES = { md: 'text-[34px]', lg: 'text-[38px]', xl: 'text-[40px]' } as const;

/** The word in Space Grotesk; `as` keeps one h1 per screen. */
export function WordTitle({
  term,
  size = 'lg',
  as: Tag = 'h1',
}: {
  term: string;
  size?: keyof typeof WORD_SIZES;
  as?: 'h1' | 'h2';
}) {
  return (
    <Tag
      className={cx(
        'm-0 font-display leading-tight font-semibold tracking-[-0.02em] break-words',
        WORD_SIZES[size],
      )}
    >
      {term}
    </Tag>
  );
}

/** Word (with its IPA underneath) + speaker on one row, as on the Review and Quiz cards. */
export function WordRow({
  term,
  size,
  phonetic,
  audioUrl,
}: {
  term: string;
  size?: keyof typeof WORD_SIZES;
  phonetic?: string | null;
  audioUrl?: string | null;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <WordTitle term={term} size={size} />
        {phonetic && <Phonetic>{phonetic}</Phonetic>}
      </div>
      <SpeakerButton text={term} audioUrl={audioUrl} />
    </div>
  );
}

/** IPA transcription, e.g. "/ˈkændɪd/". */
export function Phonetic({ children }: { children: ReactNode }) {
  return <span className="text-[15px] leading-tight text-muted">{children}</span>;
}

export function PartOfSpeech({ children }: { children: ReactNode }) {
  return <span className="text-sm text-muted italic">{children}</span>;
}

/** The part shown after "Show answer": divider, then definition and examples. */
export function RevealSection({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3.5 border-t border-border pt-4">{children}</div>;
}

/**
 * The English definition; `translation` (native-language meaning) goes directly under it,
 * 8px apart. Callers pass it only where the answer may be visible.
 */
export function Definition({
  children,
  large,
  translation,
}: {
  children: ReactNode;
  large?: boolean;
  translation?: string | null;
}) {
  const definition = (
    <p className={cx('m-0 leading-[1.45]', large ? 'text-[19px]' : 'text-lg')}>{children}</p>
  );
  if (!translation) return definition;
  return (
    <div className="flex flex-col gap-2">
      {definition}
      <TranslationRow text={translation} />
    </div>
  );
}

/** Sentence with the word in bold ink. */
export function HighlightedSentence({ sentence, term }: { sentence: string; term: string }) {
  return (
    <>
      “
      {highlightTerm(sentence, term).map((s, i) =>
        s.mark ? (
          <strong key={i} className="font-semibold text-ink">
            {s.text}
          </strong>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
      ”
    </>
  );
}

/** Example sentence on a `bg` panel (radius 12, padding 12×14). */
export function ExampleBox({ sentence, term }: { sentence: string; term: string }) {
  return (
    <p className="m-0 rounded-xl bg-bg px-3.5 py-3 text-[15px] leading-normal text-text-2">
      <HighlightedSentence sentence={sentence} term={term} />
    </p>
  );
}
