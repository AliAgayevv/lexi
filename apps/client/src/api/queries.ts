import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BulkCreateResponseSchema,
  BulkDuplicateCheckResponseSchema,
  DuplicateCheckResponseSchema,
  EncountersResponseSchema,
  MeResponseSchema,
  MnemonicSuggestResponseSchema,
  PracticeResponseSchema,
  QuizResponseSchema,
  ReadingTodayResponseSchema,
  RetentionResponseSchema,
  ReviewResponseSchema,
  SentenceFeedbackResponseSchema,
  SettingsResponseSchema,
  SourceTitlesResponseSchema,
  TodayResponseSchema,
  UsageResponseSchema,
  WordListResponseSchema,
  WordResponseSchema,
  type BulkCreateBody,
  type CreateEncounterBody,
  type CreateWordBody,
  type IntroduceBody,
  type NewWordSuggestionActionBody,
  type ReviewBody,
  type SentenceFeedbackBody,
  type TodayResponse,
  type UpdateSettingsBody,
  type UpdateWordBody,
  type WordListQuery,
  WordSuggestResponseSchema,
} from '@lexi/shared';
import { api, apiVoid } from './http';

export const keys = {
  me: ['me'] as const,
  today: ['today'] as const,
  words: (q: WordListQuery = {}) => ['words', q] as const,
  allWords: ['words'] as const,
  word: (id: string) => ['word', id] as const,
  settings: ['settings'] as const,
  usage: ['usage'] as const,
  quiz: (wordId: string) => ['quiz', wordId] as const,
  practice: ['practice'] as const,
  sourceTitles: ['words', 'source-titles'] as const,
  retention: ['retention'] as const,
  reading: ['reading'] as const,
  encounters: (wordId: string) => ['encounters', wordId] as const,
};

// --- auth ---------------------------------------------------------------

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api(MeResponseSchema, '/api/auth/me'),
    retry: false,
    staleTime: Infinity,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (password: string) =>
      api(MeResponseSchema, '/api/auth/login', { method: 'POST', body: { password } }),
    onSuccess: (me) => qc.setQueryData(keys.me, me),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiVoid('/api/auth/logout', { method: 'POST' }),
    onSuccess: () => qc.clear(),
  });
}

// --- today ----------------------------------------------------------------

export function useToday() {
  return useQuery({
    queryKey: keys.today,
    queryFn: () => api(TodayResponseSchema, '/api/session/today'),
    // The day can roll over while the app stays open.
    refetchOnWindowFocus: true,
  });
}

/** Today's studied words for free practice (read-only, nothing is rated). */
export function usePractice() {
  return useQuery({
    queryKey: keys.practice,
    queryFn: () => api(PracticeResponseSchema, '/api/session/practice'),
    staleTime: 0,
  });
}

function useSetToday() {
  const qc = useQueryClient();
  return (today: TodayResponse | null) => {
    if (today) qc.setQueryData(keys.today, today);
    void qc.invalidateQueries({ queryKey: keys.allWords });
  };
}

export function useSubmitReview() {
  const setToday = useSetToday();
  return useMutation({
    mutationFn: (body: ReviewBody) =>
      api(ReviewResponseSchema, '/api/reviews', { method: 'POST', body }),
    onSuccess: (res) => setToday(res.today),
  });
}

/** Holds on to the new Today state: the caller applies it once the user has read the feedback. */
export function useSentenceFeedback() {
  return useMutation({
    mutationFn: (body: SentenceFeedbackBody) =>
      api(SentenceFeedbackResponseSchema, '/api/ai/sentence-feedback', { method: 'POST', body }),
  });
}

export function useApplyToday() {
  return useSetToday();
}

export function useIntroduce() {
  const setToday = useSetToday();
  return useMutation({
    mutationFn: (body: IntroduceBody) =>
      api(TodayResponseSchema, '/api/session/introduce', { method: 'POST', body }),
    onSuccess: (today) => setToday(today),
  });
}

/** "Apply" / "Not now" on the Done screen's new-words-per-day suggestion. */
export function useNewWordSuggestionAction() {
  const setToday = useSetToday();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewWordSuggestionActionBody) =>
      api(TodayResponseSchema, '/api/session/new-word-suggestion', { method: 'POST', body }),
    onSuccess: (today) => {
      setToday(today);
      void qc.invalidateQueries({ queryKey: keys.settings });
    },
  });
}

/** True retention over the last 30 days (Words page). */
export function useRetention() {
  return useQuery({
    queryKey: keys.retention,
    queryFn: () => api(RetentionResponseSchema, '/api/stats/retention'),
  });
}

// --- words ----------------------------------------------------------------

function wordsPath(q: WordListQuery): string {
  const params = new URLSearchParams();
  if (q.q) params.set('q', q.q);
  if (q.status) params.set('status', q.status);
  if (q.entryType) params.set('entryType', q.entryType);
  if (q.sourceTitle) params.set('sourceTitle', q.sourceTitle);
  const s = params.toString();
  return s ? `/api/words?${s}` : '/api/words';
}

export function useWords(q: WordListQuery = {}) {
  return useQuery({
    queryKey: keys.words(q),
    queryFn: () => api(WordListResponseSchema, wordsPath(q)),
    placeholderData: (prev) => prev,
  });
}

export function useWord(id: string) {
  return useQuery({
    queryKey: keys.word(id),
    queryFn: () => api(WordResponseSchema, `/api/words/${encodeURIComponent(id)}`),
  });
}

/** Titles of word sources: recent ones for autocomplete, all for the list filter. */
export function useSourceTitles(enabled = true) {
  return useQuery({
    queryKey: keys.sourceTitles,
    queryFn: () => api(SourceTitlesResponseSchema, '/api/words/source-titles'),
    enabled,
  });
}

export function checkDuplicates(term: string) {
  return api(DuplicateCheckResponseSchema, `/api/words/check?term=${encodeURIComponent(term)}`);
}

/** Which of these terms already exist; used to flag duplicates before a bulk add. */
export function checkBulkDuplicates(terms: string[]) {
  return api(BulkDuplicateCheckResponseSchema, '/api/words/check-bulk', {
    method: 'POST',
    body: { terms },
  });
}

/** AI suggestions for 1–10 terms (dictionary + AI). Throws 429 SUGGEST_LIMIT with details.remainingToday. */
export function suggestWords(terms: string[]) {
  return api(WordSuggestResponseSchema, '/api/ai/word-suggest', {
    method: 'POST',
    body: { terms },
  });
}

export function useEncounters(wordId: string, enabled = true) {
  return useQuery({
    queryKey: keys.encounters(wordId),
    queryFn: () =>
      api(EncountersResponseSchema, `/api/words/${encodeURIComponent(wordId)}/encounters`),
    enabled,
  });
}

/** "I met it again": logs a WILD encounter (never touches the schedule). */
export function useLogEncounter(wordId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateEncounterBody) =>
      api(EncountersResponseSchema, `/api/words/${encodeURIComponent(wordId)}/encounters`, {
        method: 'POST',
        body,
      }),
    onSuccess: (res) => {
      qc.setQueryData(keys.encounters(wordId), res);
      void qc.invalidateQueries({ queryKey: keys.allWords });
    },
  });
}

/** Two memory-hint options for a leech (AI, counts toward the daily suggestion limit). */
export function suggestMnemonic(wordId: string) {
  return api(MnemonicSuggestResponseSchema, '/api/ai/mnemonic', {
    method: 'POST',
    body: { wordId },
  });
}

/**
 * Saves (or clears) a word's memory hint. Today is left alone on purpose: the card being
 * reviewed must not jump while the user is still on it.
 */
export function useSaveMnemonic(wordId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (mnemonic: string | null) =>
      api(WordResponseSchema, `/api/words/${encodeURIComponent(wordId)}`, {
        method: 'PATCH',
        body: { mnemonic },
      }),
    onSuccess: (res) => {
      qc.setQueryData(keys.word(wordId), res);
      void qc.invalidateQueries({ queryKey: keys.allWords });
    },
  });
}

/** "Not now" on the leech banner: hidden until the next lapse. */
export function useSnoozeLeech(wordId: string) {
  return useMutation({
    mutationFn: () =>
      api(WordResponseSchema, `/api/words/${encodeURIComponent(wordId)}/leech/snooze`, {
        method: 'POST',
      }),
  });
}

/** Puts an existing word into a similar-word group (after "Add to group"). */
export function setWordGroup(id: string, confusableGroup: string) {
  return api(WordResponseSchema, `/api/words/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { confusableGroup },
  });
}

function useInvalidateWords() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: keys.allWords });
    void qc.invalidateQueries({ queryKey: keys.today });
  };
}

export function useCreateWord() {
  const invalidate = useInvalidateWords();
  return useMutation({
    mutationFn: (body: CreateWordBody) =>
      api(WordResponseSchema, '/api/words', { method: 'POST', body }),
    onSuccess: invalidate,
  });
}

export function useBulkCreate() {
  const invalidate = useInvalidateWords();
  return useMutation({
    mutationFn: (body: BulkCreateBody) =>
      api(BulkCreateResponseSchema, '/api/words/bulk', { method: 'POST', body }),
    onSuccess: invalidate,
  });
}

export function useUpdateWord(id: string) {
  const invalidate = useInvalidateWords();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateWordBody) =>
      api(WordResponseSchema, `/api/words/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
    onSuccess: (res) => {
      qc.setQueryData(keys.word(id), res);
      invalidate();
    },
  });
}

export function useDeleteWord() {
  const invalidate = useInvalidateWords();
  return useMutation({
    mutationFn: (id: string) =>
      apiVoid(`/api/words/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useRequeueWord() {
  const invalidate = useInvalidateWords();
  return useMutation({
    mutationFn: (id: string) =>
      api(WordResponseSchema, `/api/words/${encodeURIComponent(id)}/requeue`, { method: 'POST' }),
    onSuccess: invalidate,
  });
}

// --- daily reading -----------------------------------------------------------

/** Today's cached passage (never calls the AI). */
export function useReadingToday(enabled = true) {
  return useQuery({
    queryKey: keys.reading,
    queryFn: () => api(ReadingTodayResponseSchema, '/api/reading/today'),
    enabled,
  });
}

/** Generates the first passage of the day, or "New text" (one READING request). */
export function useGenerateReading() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api(ReadingTodayResponseSchema, '/api/reading/today', { method: 'POST' }),
    onSuccess: (res) => {
      qc.setQueryData(keys.reading, res);
      void qc.invalidateQueries({ queryKey: keys.usage });
    },
  });
}

/** "Done": logs a READING encounter per target word; calling it again adds nothing. */
export function useCompleteReading() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api(ReadingTodayResponseSchema, `/api/reading/${encodeURIComponent(id)}/complete`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      qc.setQueryData(keys.reading, res);
      void qc.invalidateQueries({ queryKey: keys.allWords });
      void qc.invalidateQueries({ queryKey: ['encounters'] });
    },
  });
}

// --- quiz, settings, usage --------------------------------------------------

export function useQuizWord(wordId: string) {
  return useQuery({
    queryKey: keys.quiz(wordId),
    queryFn: () => api(QuizResponseSchema, `/api/quiz/${encodeURIComponent(wordId)}`),
    retry: false,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: keys.settings,
    queryFn: () => api(SettingsResponseSchema, '/api/settings'),
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateSettingsBody) =>
      api(SettingsResponseSchema, '/api/settings', { method: 'PUT', body }),
    onSuccess: (res) => {
      qc.setQueryData(keys.settings, res);
      void qc.invalidateQueries({ queryKey: keys.today });
    },
  });
}

export function useUsage() {
  return useQuery({ queryKey: keys.usage, queryFn: () => api(UsageResponseSchema, '/api/usage') });
}
