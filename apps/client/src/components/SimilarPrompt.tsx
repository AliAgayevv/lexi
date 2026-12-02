import type { SimilarWord } from '@lexi/shared';
import { FeedbackBanner, SmallButton } from './ui';

/** "Similar to: effect — add to the same group?" The group is set only on "Add to group". */
export function SimilarPrompt({
  similar,
  onAdd,
  onIgnore,
}: {
  similar: SimilarWord;
  onAdd: () => void;
  onIgnore: () => void;
}) {
  return (
    <FeedbackBanner tone="hard">
      <p className="m-0">
        <strong className="font-semibold">Similar to: {similar.term}</strong> — add to the same
        group?
      </p>
      <div className="mt-2 flex gap-2">
        <SmallButton onClick={onAdd}>Add to group</SmallButton>
        <SmallButton onClick={onIgnore}>Ignore</SmallButton>
      </div>
    </FeedbackBanner>
  );
}
