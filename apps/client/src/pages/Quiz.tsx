import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { Rating } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { CardBackCollocations, CardBackNotes } from '../components/CardBack';
import { useQuizWord, useSubmitReview } from '../api/queries';
import {
  Button,
  Definition,
  ExampleBox,
  FeedbackBanner,
  Loading,
  RatingBar,
  RevealSection,
  SessionHeader,
  Spacer,
  StudyCard,
  WordRow,
} from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';

/**
 * The single card opened from a quiz notification: reveal → rate → back to Today.
 * The answer is logged only; it never changes the review schedule.
 */
export function Quiz() {
  const { wordId = '' } = useParams();
  const quiz = useQuizWord(wordId);
  const submit = useSubmitReview();
  const navigate = useNavigate();
  const [revealed, setRevealed] = useState(false);
  const shownAt = useRef(performance.now());
  const after = useRef(0);

  const reveal = () => {
    if (revealed) return;
    after.current = Math.round(performance.now() - shownAt.current);
    setRevealed(true);
  };
  useHotkeys({ ' ': reveal, Enter: reveal }, quiz.isSuccess && !revealed);

  const header = <SessionHeader title="Quick quiz" compact />;
  if (quiz.isPending) return <Loading />;
  if (quiz.isError) {
    return (
      <>
        {header}
        <main className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-8">
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(quiz.error)}
          </FeedbackBanner>
        </main>
      </>
    );
  }
  const word = quiz.data.word;

  const rate = (rating: Rating) =>
    submit.mutate(
      {
        wordId: word.id,
        rating,
        format: 'RECOGNITION',
        source: 'QUIZ_NOTIFICATION',
        responseMs: after.current,
      },
      { onSuccess: () => void navigate('/', { replace: true }) },
    );

  return (
    <>
      {header}
      <main className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-8">
        <StudyCard label="Recall the meaning" spacing="compact">
          <WordRow term={word.term} size="md" phonetic={word.phonetic} audioUrl={word.audioUrl} />
          {revealed && (
            <RevealSection>
              <Definition translation={word.translation}>{word.definition}</Definition>
              <CardBackCollocations word={word} />
              {word.examples.slice(0, 1).map((example) => (
                <ExampleBox key={example} sentence={example} term={word.term} />
              ))}
              <CardBackNotes word={word} />
            </RevealSection>
          )}
        </StudyCard>
        {submit.isError && (
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(submit.error)}
          </FeedbackBanner>
        )}
        <Spacer />
        {revealed ? (
          <div className="flex flex-col gap-2.5">
            <RatingBar compact disabled={submit.isPending} onRate={rate} />
            <p className="m-0 text-center text-[13px] leading-[1.45] text-muted">
              Quiz answers are only logged — they don't change your review schedule.
            </p>
          </div>
        ) : (
          <Button variant="dark" onClick={reveal}>
            Show answer
          </Button>
        )}
      </main>
    </>
  );
}
