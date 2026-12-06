import { useNavigate, useParams } from 'react-router';
import { errorMessage } from '../api/http';
import { useUpdateWord, useWord } from '../api/queries';
import { WordForm } from '../components/WordForm';
import { FeedbackBanner, Loading, SessionHeader } from '../components/ui';

export function EditWord() {
  const { id = '' } = useParams();
  const word = useWord(id);
  const update = useUpdateWord(id);
  const navigate = useNavigate();

  const header = (
    <SessionHeader
      title="Edit word"
      subtitle={word.data?.word.term}
      closeTo="/words"
      closeLabel="Back to words"
    />
  );
  if (word.isPending) return <Loading />;
  if (word.isError) {
    return (
      <>
        {header}
        <main className="flex flex-1 flex-col px-5 pt-5 pb-8">
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(word.error)}
          </FeedbackBanner>
        </main>
      </>
    );
  }
  const w = word.data.word;

  return (
    <>
      {header}
      <main className="flex flex-1 flex-col gap-3.5 px-5 pt-5 pb-8">
        <WordForm
          initial={{
            term: w.term,
            definition: w.definition,
            examples: w.examples.length > 0 ? w.examples : [''],
            partOfSpeech: w.partOfSpeech ?? '',
            notes: w.notes ?? '',
            confusableGroup: w.confusableGroup ?? '',
            translation: w.translation ?? '',
            entryType: w.entryType,
            origin: w.origin ?? '',
            collocations: w.collocations,
            collocationNote: w.collocationNote ?? '',
            sourceType: w.sourceType ?? '',
            sourceTitle: w.sourceTitle ?? '',
            contextSentence: w.contextSentence ?? '',
          }}
          submitLabel="Save"
          busy={update.isPending}
          onSubmit={(input) => update.mutate(input, { onSuccess: () => void navigate('/words') })}
        />
        {update.isError && (
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(update.error)}
          </FeedbackBanner>
        )}
      </main>
    </>
  );
}
