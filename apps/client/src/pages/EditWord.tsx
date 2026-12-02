import { useNavigate, useParams } from 'react-router';
import { errorMessage } from '../api/http';
import { useUpdateWord, useWord } from '../api/queries';
import { WordForm } from '../components/WordForm';
import { Loading, Notice, PageTitle } from '../components/ui';

export function EditWord() {
  const { id = '' } = useParams();
  const word = useWord(id);
  const update = useUpdateWord(id);
  const navigate = useNavigate();

  if (word.isPending) return <Loading />;
  if (word.isError) return <Notice tone="error">{errorMessage(word.error)}</Notice>;
  const w = word.data.word;

  return (
    <div>
      <PageTitle>Edit “{w.term}”</PageTitle>
      <WordForm
        initial={{
          term: w.term,
          definition: w.definition,
          examples: w.examples.length > 0 ? w.examples : [''],
          partOfSpeech: w.partOfSpeech ?? '',
          notes: w.notes ?? '',
          confusableGroup: w.confusableGroup ?? '',
        }}
        submitLabel="Save"
        busy={update.isPending}
        onSubmit={(input) => update.mutate(input, { onSuccess: () => void navigate('/words') })}
      />
      {update.isError && (
        <div className="mt-4">
          <Notice tone="error">{errorMessage(update.error)}</Notice>
        </div>
      )}
    </div>
  );
}
