import { useId, useState } from 'react';
import { CONTEXT_SENTENCE_MAX, SOURCE_TITLE_MAX } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { useLogEncounter, useSourceTitles } from '../api/queries';
import { SmallButton, TextArea, TextButton, TextInput } from './ui';

/**
 * "I met it again": a button that opens an optional title + sentence and logs a WILD
 * encounter. Encounters never change the review schedule.
 */
export function MetAgain({
  wordId,
  term,
  onLogged,
}: {
  wordId: string;
  term: string;
  onLogged?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [sentence, setSentence] = useState('');
  const [done, setDone] = useState(false);
  const log = useLogEncounter(wordId);
  const titles = useSourceTitles(open);
  const titleId = useId();
  const sentenceId = useId();
  const listId = useId();

  if (done) return <p className="m-0 text-[13px] font-medium text-good">Logged — nice catch.</p>;
  if (!open) {
    return <SmallButton onClick={() => setOpen(true)}>I met it again</SmallButton>;
  }
  const save = () =>
    log.mutate(
      { sourceTitle: title, contextSentence: sentence },
      {
        onSuccess: () => {
          setDone(true);
          onLogged?.();
        },
      },
    );
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3">
      <p className="m-0 text-sm font-semibold text-text-2">Where did you meet “{term}”?</p>
      <label htmlFor={titleId} className="text-[13px] text-muted">
        Title (optional)
      </label>
      <TextInput
        id={titleId}
        list={listId}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={SOURCE_TITLE_MAX}
        size="sm"
      />
      <datalist id={listId}>
        {(titles.data?.recent ?? []).map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <label htmlFor={sentenceId} className="text-[13px] text-muted">
        Sentence (optional)
      </label>
      <TextArea
        id={sentenceId}
        rows={2}
        value={sentence}
        onChange={(e) => setSentence(e.target.value)}
        maxLength={CONTEXT_SENTENCE_MAX}
      />
      <div className="flex items-center gap-2">
        <SmallButton disabled={log.isPending} onClick={save}>
          {log.isPending ? 'Saving…' : 'Log it'}
        </SmallButton>
        <TextButton onClick={() => setOpen(false)}>Cancel</TextButton>
      </div>
      {log.isError && <p className="m-0 text-sm text-again">{errorMessage(log.error)}</p>}
    </div>
  );
}
