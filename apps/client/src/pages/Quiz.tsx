import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Rating } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { useQuizWord, useSubmitReview } from '../api/queries';
import { RatingBar } from '../components/RatingBar';
import { Button, Card, Loading, Notice } from '../components/ui';
import { TermHeading, WordDetails } from '../components/WordDetails';
import { useHotkeys } from '../hooks/useHotkeys';

/** The single card opened from a quiz notification: reveal → rate. Logged, not scheduled. */
export function Quiz() {
  const { wordId = '' } = useParams();
  const quiz = useQuizWord(wordId);
  const submit = useSubmitReview();
  const [revealed, setRevealed] = useState(false);
  const shownAt = useRef(performance.now());
  const after = useRef(0);

  const reveal = () => {
    if (revealed) return;
    after.current = Math.round(performance.now() - shownAt.current);
    setRevealed(true);
  };
  useHotkeys({ ' ': reveal, Enter: reveal }, quiz.isSuccess && !revealed);

  if (quiz.isPending) return <Loading />;
  if (quiz.isError) return <Notice tone="error">{errorMessage(quiz.error)}</Notice>;
  const word = quiz.data.word;

  const rate = (rating: Rating) =>
    submit.mutate({
      wordId: word.id,
      rating,
      format: 'RECOGNITION',
      source: 'QUIZ_NOTIFICATION',
      responseMs: after.current,
    });

  if (submit.isSuccess) {
    return (
      <Card className="space-y-4 text-center">
        <p className="font-serif text-3xl">Thanks — noted.</p>
        <Link to="/" className="underline underline-offset-4">
          Go to Today
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500">Quick quiz</p>
      <Card className="space-y-8">
        <TermHeading word={word} size="xl" />
        {revealed ? (
          <>
            <WordDetails word={word} showTerm={false} />
            <RatingBar disabled={submit.isPending} onRate={rate} />
          </>
        ) : (
          <>
            <p className="text-lg text-stone-500">What does it mean?</p>
            <Button block onClick={reveal} hint="Space">
              Show
            </Button>
          </>
        )}
      </Card>
      {submit.isError && <Notice tone="error">{errorMessage(submit.error)}</Notice>}
    </div>
  );
}
