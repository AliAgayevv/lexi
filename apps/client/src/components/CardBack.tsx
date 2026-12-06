import type { WordCard } from '@lexi/shared';
import { CollocationList, CollocationNote, MnemonicNote, OriginNote, SourceQuote } from './ui';

/**
 * Back-of-card extras. Callers render them only once the answer is shown: the collocation
 * note may quote the native language and the context sentence contains the word.
 */
export function CardBackCollocations({ word }: { word: WordCard }) {
  if (word.collocations.length === 0 && !word.collocationNote) return null;
  return (
    <>
      <CollocationList items={word.collocations} />
      {word.collocationNote && <CollocationNote note={word.collocationNote} />}
    </>
  );
}

export function CardBackNotes({ word }: { word: WordCard }) {
  const origin = word.entryType === 'IDIOM' ? word.origin : null;
  return (
    <>
      {/* Set on the card only while the word is a leech. */}
      {word.mnemonic && <MnemonicNote text={word.mnemonic} />}
      {origin && <OriginNote origin={origin} />}
      {word.contextSentence ? (
        <SourceQuote sentence={word.contextSentence} title={word.sourceTitle} term={word.term} />
      ) : (
        word.sourceTitle && (
          <p className="m-0 text-[13px] text-muted">Found in: {word.sourceTitle}</p>
        )
      )}
    </>
  );
}

export function hasCardBackExtras(word: WordCard): boolean {
  return (
    word.collocations.length > 0 ||
    word.collocationNote !== null ||
    (word.entryType === 'IDIOM' && word.origin !== null) ||
    word.contextSentence !== null ||
    word.sourceTitle !== null ||
    word.mnemonic !== null
  );
}
