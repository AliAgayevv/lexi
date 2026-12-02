import { errorMessage } from '../../api/http';
import { useToday } from '../../api/queries';
import { ProgressLine } from '../../components/ProgressLine';
import { Stepper } from '../../components/Stepper';
import { Button, Loading, Notice } from '../../components/ui';
import { DoneStep } from './DoneStep';
import { NewWordsStep } from './NewWordsStep';
import { ReviewStep } from './ReviewStep';
import { SentenceStep } from './SentenceStep';

/** Reviews → Sentences → New words → Done. The server decides the current step. */
export function TodayPage() {
  const today = useToday();

  if (today.isPending) return <Loading />;
  if (today.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{errorMessage(today.error)}</Notice>
        <Button variant="secondary" onClick={() => void today.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const data = today.data;
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Stepper step={data.step} />
        <ProgressLine progress={data.progress} />
      </div>
      {data.backlogNotice && data.step !== 'DONE' && (
        <Notice tone="warn">{data.backlogNotice}</Notice>
      )}

      {data.step === 'REVIEWS' && <ReviewStep cards={data.reviews} />}
      {data.step === 'SENTENCES' && <SentenceStep words={data.sentenceWords} />}
      {data.step === 'NEW_WORDS' && (
        <NewWordsStep
          key={data.newWords.map((w) => w.id).join()}
          day={data.day}
          words={data.newWords}
        />
      )}
      {data.step === 'DONE' && <DoneStep today={data} />}
    </div>
  );
}
