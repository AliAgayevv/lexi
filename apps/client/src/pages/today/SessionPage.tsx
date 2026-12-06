import { Navigate } from 'react-router';
import { errorMessage } from '../../api/http';
import { useToday } from '../../api/queries';
import { Button, FeedbackBanner, Loading, SessionHeader } from '../../components/ui';
import { NewWordsStep } from './NewWordsStep';
import { ReviewStep } from './ReviewStep';
import { SentenceStep } from './SentenceStep';

/**
 * /session: the current step full screen (Reviews → Sentences → New words). The server
 * decides the step; when the day is done the user goes back to the Today overview.
 */
export function SessionPage() {
  const today = useToday();

  if (today.isPending) return <Loading />;
  if (today.isError) {
    return (
      <>
        <SessionHeader title="Today" />
        <main className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-8">
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(today.error)}
          </FeedbackBanner>
          <Button variant="secondary" onClick={() => void today.refetch()}>
            Try again
          </Button>
        </main>
      </>
    );
  }

  const data = today.data;
  switch (data.step) {
    case 'REVIEWS':
      return <ReviewStep cards={data.reviews} progress={data.progress} />;
    case 'SENTENCES':
      return <SentenceStep words={data.sentenceWords} />;
    case 'NEW_WORDS':
      return (
        <NewWordsStep
          key={data.newWords.map((w) => w.id).join()}
          day={data.day}
          words={data.newWords}
          target={data.introRecallTarget}
        />
      );
    default:
      return <Navigate to="/" replace />;
  }
}
