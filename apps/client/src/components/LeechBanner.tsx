import { LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { MNEMONIC_MAX, type MnemonicOption, type ReviewCard } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { suggestMnemonic, useSaveMnemonic, useSettings, useSnoozeLeech } from '../api/queries';
import { FeedbackBanner, MnemonicNote, SmallButton, TextArea, TextButton } from './ui';

const KIND_LABEL: Record<MnemonicOption['kind'], string> = {
  PARTS: 'Word parts',
  KEYWORD: 'Sound-alike',
};

type Stage =
  | { name: 'prompt' }
  | { name: 'loading' }
  | { name: 'choose'; options: MnemonicOption[] }
  | { name: 'edit'; text: string }
  | { name: 'saved'; text: string }
  | { name: 'closed' };

/**
 * Shown after the answer on a leech's review card. BANNER: "This word keeps slipping — add
 * a memory hint?" with Suggest hints / Write my own / Not now. EDIT_HINT: a small "Hint not
 * helping? Edit it" link. Never changes the schedule; rating the card works as usual.
 */
export function LeechBanner({ card }: { card: ReviewCard }) {
  const { word } = card;
  const [stage, setStage] = useState<Stage>(
    card.leech === 'BANNER' ? { name: 'prompt' } : { name: 'closed' },
  );
  const [error, setError] = useState<string | null>(null);
  const save = useSaveMnemonic(word.id);
  const snooze = useSnoozeLeech(word.id);
  const settings = useSettings();
  const canSuggest = settings.data?.aiConfigured === true;
  const textId = useId();

  if (card.leech === null) return null;

  const suggest = async () => {
    setError(null);
    setStage({ name: 'loading' });
    try {
      const res = await suggestMnemonic(word.id);
      if (res.options.length === 0) {
        setError('No good hint this time. Write your own?');
        setStage({ name: 'edit', text: '' });
      } else {
        setStage({ name: 'choose', options: res.options });
      }
    } catch (err) {
      setError(errorMessage(err));
      setStage({ name: 'edit', text: word.mnemonic ?? '' });
    }
  };

  const errorBanner = error && (
    <FeedbackBanner tone="wrong" alert>
      {error}
    </FeedbackBanner>
  );

  switch (stage.name) {
    case 'closed':
      return card.leech === 'EDIT_HINT' ? (
        <TextButton
          className="-mt-2 text-[13px]"
          onClick={() => setStage({ name: 'edit', text: word.mnemonic ?? '' })}
        >
          Hint not helping? Edit it
        </TextButton>
      ) : null;
    case 'prompt':
      return (
        <section
          aria-label="Stubborn word"
          className="flex flex-col gap-3 rounded-xl bg-hard-bg px-4 py-3.5 text-hard"
        >
          <p className="m-0 text-[15px] leading-normal">
            This word keeps slipping — add a memory hint?
          </p>
          <div className="flex flex-wrap gap-2">
            {canSuggest && <SmallButton onClick={() => void suggest()}>Suggest hints</SmallButton>}
            <SmallButton onClick={() => setStage({ name: 'edit', text: '' })}>
              Write my own
            </SmallButton>
            <SmallButton
              disabled={snooze.isPending}
              onClick={() =>
                snooze.mutate(undefined, { onSuccess: () => setStage({ name: 'closed' }) })
              }
            >
              Not now
            </SmallButton>
          </div>
          {snooze.isError && <p className="m-0 text-sm">{errorMessage(snooze.error)}</p>}
        </section>
      );
    case 'loading':
      return (
        <p className="m-0 flex items-center gap-2 text-sm text-muted" role="status">
          <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
          Finding memory hints…
        </p>
      );
    case 'choose':
      return (
        <section aria-label="Pick a memory hint" className="flex flex-col gap-2">
          <p className="m-0 text-sm font-medium text-text-2">Pick one, then edit it:</p>
          {stage.options.map((o) => (
            <button
              key={o.kind}
              type="button"
              onClick={() => setStage({ name: 'edit', text: o.text })}
              className="flex flex-col gap-1 rounded-xl border border-border-input bg-surface px-3.5 py-3 text-left hover:bg-bg"
            >
              <span className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
                {KIND_LABEL[o.kind]}
              </span>
              <span className="text-[15px] leading-normal text-ink">{o.text}</span>
            </button>
          ))}
          <TextButton onClick={() => setStage({ name: 'edit', text: '' })}>Write my own</TextButton>
        </section>
      );
    case 'edit':
      return (
        <section aria-label="Edit memory hint" className="flex flex-col gap-2">
          {errorBanner}
          <label htmlFor={textId} className="text-sm font-medium text-text-2">
            Memory hint
          </label>
          <TextArea
            id={textId}
            rows={3}
            maxLength={MNEMONIC_MAX}
            value={stage.text}
            onChange={(e) => setStage({ name: 'edit', text: e.target.value })}
            placeholder="A picture, a story or word parts that link the word to its meaning"
          />
          <div className="flex flex-wrap items-center gap-2">
            <SmallButton
              disabled={stage.text.trim() === '' || save.isPending}
              onClick={() => {
                const text = stage.text.trim();
                save.mutate(text, { onSuccess: () => setStage({ name: 'saved', text }) });
              }}
            >
              {save.isPending ? 'Saving…' : 'Save hint'}
            </SmallButton>
            {canSuggest && card.leech === 'EDIT_HINT' && (
              <SmallButton onClick={() => void suggest()}>Suggest hints</SmallButton>
            )}
            <TextButton onClick={() => setStage({ name: 'closed' })}>Cancel</TextButton>
          </div>
          {save.isError && (
            <FeedbackBanner tone="wrong" alert>
              {errorMessage(save.error)}
            </FeedbackBanner>
          )}
        </section>
      );
    case 'saved':
      return <MnemonicNote text={stage.text} />;
  }
}
