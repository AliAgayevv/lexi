import type { ReactNode } from 'react';
import type { WordSuggestResult } from '@lexi/shared';

const LABEL: Record<WordSuggestResult['source'], string> = {
  DICTIONARY_AI: 'Dictionary + AI',
  AI: 'AI',
};

/** Small 13px muted note under a field that a suggestion filled. */
export function SourceTag({
  source,
  children,
}: {
  source: WordSuggestResult['source'];
  children?: ReactNode;
}) {
  return (
    <span className="text-[13px] leading-[1.45] text-muted">
      <span className="font-medium">{LABEL[source]}</span>
      {children && <> · {children}</>}
    </span>
  );
}
