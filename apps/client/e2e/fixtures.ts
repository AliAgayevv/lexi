import type {
  PracticeResponse,
  RatingPreviews,
  SentenceFeedbackResponse,
  SentenceWord,
  SettingsResponse,
  TodayResponse,
  UsageResponse,
  WordCard,
  WordDto,
  WordListResponse,
  WordSuggestResult,
} from '@lexi/shared';

/** Wednesday, 2 December 2026, 12:00 in London (the mockups' date). */
export const NOW = new Date('2026-12-02T12:00:00Z');
const DAY = 86_400_000;
const inDays = (n: number) => new Date(NOW.getTime() + n * DAY).toISOString();

/** The intervals the Review mockup shows: 1 / 3 / 7 / 16 days. */
export const PREVIEWS: RatingPreviews = {
  AGAIN: inDays(1),
  HARD: inDays(3),
  GOOD: inDays(7),
  EASY: inDays(16),
};

const TRANSLATIONS: Record<string, string> = {
  meticulous: 'titiz, özenli',
  mitigate: 'hafifletmek, azaltmak',
  candid: 'samimi, açık sözlü',
  reluctant: 'isteksiz, gönülsüz',
  ubiquitous: 'her yerde olan',
};
const PHONETICS: Record<string, string> = {
  meticulous: '/məˈtɪkjələs/',
  mitigate: '/ˈmɪtɪɡeɪt/',
  candid: '/ˈkændɪd/',
  reluctant: '/rɪˈlʌktənt/',
  ubiquitous: '/juːˈbɪkwɪtəs/',
};

const card = (
  id: string,
  term: string,
  definition: string,
  examples: string[],
  partOfSpeech: string | null = null,
  notes: string | null = null,
): WordCard => ({
  id,
  term,
  definition,
  examples,
  partOfSpeech,
  notes,
  translation: TRANSLATIONS[term] ?? null,
  phonetic: PHONETICS[term] ?? null,
  audioUrl: null,
  entryType: 'WORD',
  origin: null,
  collocations: [],
  collocationNote: null,
  sourceType: null,
  sourceTitle: null,
  contextSentence: null,
  mnemonic: null,
});

export const WORDS = {
  meticulous: card(
    'w-meticulous',
    'meticulous',
    'showing great attention to detail; very careful and precise',
    ['She kept meticulous records of every expense.'],
    'adjective',
  ),
  mitigate: card(
    'w-mitigate',
    'mitigate',
    'to make something less severe, serious or harmful',
    ['New rules were introduced to mitigate the risk of flooding.'],
    'verb',
  ),
  candid: card(
    'w-candid',
    'candid',
    'truthful and straightforward; frank',
    [
      "To be candid, I don't think the plan will work.",
      'She gave a candid interview about her early career.',
    ],
    'adjective',
    'often in “candid feedback”, “candid photo”.',
  ),
  deter: card(
    'w-deter',
    'deter',
    'to discourage someone from doing something',
    ['High prices deter buyers.'],
    'verb',
  ),
  frugal: card(
    'w-frugal',
    'frugal',
    'careful with money; not wasteful',
    ['He lives a frugal life.'],
    'adjective',
  ),
  reluctant: card(
    'w-reluctant',
    'reluctant',
    'unwilling and hesitant to do something',
    ['She was reluctant to admit her mistake.'],
    'adjective',
  ),
  tentative: card(
    'w-tentative',
    'tentative',
    'not certain or fixed; provisional',
    ['We made tentative plans for the summer.'],
    'adjective',
  ),
  concise: card(
    'w-concise',
    'concise',
    'giving a lot of information clearly in few words',
    ['Keep your answers concise.'],
    'adjective',
  ),
  ubiquitous: card(
    'w-ubiquitous',
    'ubiquitous',
    'present, appearing or found everywhere',
    ['Smartphones have become ubiquitous in daily life.'],
    'adjective',
  ),
  resilient: card(
    'w-resilient',
    'resilient',
    'able to recover quickly from difficulties',
    ['Children are often remarkably resilient.'],
    'adjective',
  ),
  ambiguous: card(
    'w-ambiguous',
    'ambiguous',
    'open to more than one meaning',
    ['The wording of the contract is ambiguous.'],
    'adjective',
  ),
  eloquent: card(
    'w-eloquent',
    'eloquent',
    'fluent and persuasive in speaking or writing',
    ['She gave an eloquent speech.'],
    'adjective',
  ),
  pragmatic: card(
    'w-pragmatic',
    'pragmatic',
    'dealing with things sensibly and realistically',
    ['We need a pragmatic approach.'],
    'adjective',
  ),
  scrutinize: card(
    'w-scrutinize',
    'scrutinize',
    'to examine closely and thoroughly',
    ['Investors scrutinize the report.'],
    'verb',
  ),
  inevitable: card(
    'w-inevitable',
    'inevitable',
    'certain to happen; unavoidable',
    ['Change is inevitable.'],
    'adjective',
  ),
} satisfies Record<string, WordCard>;

const baseToday: TodayResponse = {
  day: '2026-12-02',
  step: 'REVIEWS',
  progress: {
    reviewsDone: 0,
    reviewsLeft: 14,
    sentencesDone: 0,
    sentencesLeft: 6,
    newDone: 0,
    newLeft: 6,
  },
  backlogNotice: null,
  newWordSuggestion: null,
  introRecallTarget: 2,
  reviews: [],
  sentenceWords: [],
  newWords: [],
  queueSize: 42,
};

/** Main: nothing done yet, reviews are next. */
export const todayStart: TodayResponse = {
  ...baseToday,
  reviews: [
    {
      word: WORDS.meticulous,
      format: 'RECOGNITION',
      cloze: null,
      phrase: null,
      leech: null,
      isRetry: false,
      previews: PREVIEWS,
    },
  ],
};

/** Review "3 of 14": a recognition card. */
export const todayReview: TodayResponse = {
  ...todayStart,
  progress: { ...baseToday.progress, reviewsDone: 2, reviewsLeft: 12 },
};

/** Cloze "9 of 14". */
export const todayCloze: TodayResponse = {
  ...baseToday,
  progress: { ...baseToday.progress, reviewsDone: 8, reviewsLeft: 6 },
  reviews: [
    {
      word: WORDS.mitigate,
      format: 'CLOZE',
      cloze: {
        text: 'New rules were introduced to _____ the risk of flooding.',
        answer: 'mitigate',
        accepted: ['mitigate'],
      },
      phrase: null,
      leech: null,
      isRetry: false,
      previews: PREVIEWS,
    },
  ],
};

const sentenceWord = (w: WordCard, doneToday: boolean): SentenceWord => ({
  ...w,
  doneToday,
  previews: doneToday ? null : PREVIEWS,
});

/** Sentences "word 4 of 6": three done, "reluctant" is next. */
export const todaySentences: TodayResponse = {
  ...baseToday,
  step: 'SENTENCES',
  progress: {
    ...baseToday.progress,
    reviewsDone: 14,
    reviewsLeft: 0,
    sentencesDone: 3,
    sentencesLeft: 3,
  },
  sentenceWords: [
    sentenceWord(WORDS.candid, true),
    sentenceWord(WORDS.deter, true),
    sentenceWord(WORDS.frugal, true),
    sentenceWord(WORDS.reluctant, false),
    sentenceWord(WORDS.tentative, false),
    sentenceWord(WORDS.concise, false),
  ],
};

export const SENTENCE_TEXT = 'He was reluctant for joining the meeting because he was tired.';

export const sentenceFeedback: SentenceFeedbackResponse = {
  status: 'OK',
  attemptId: 'a-1',
  feedback: {
    verdict: 'MINOR_ISSUES',
    correctedText: 'He was reluctant to join the meeting because he was tired.',
    explanation: '“Reluctant” takes to + verb, not “for + -ing”. The meaning is used correctly.',
    perWord: [{ term: 'reluctant', verdict: 'MINOR_ISSUES', note: 'Use “reluctant to join”.' }],
  },
  ratings: { [WORDS.reluctant.id]: 'HARD' },
  today: {
    ...todaySentences,
    progress: { ...todaySentences.progress, sentencesDone: 4, sentencesLeft: 2 },
    sentenceWords: todaySentences.sentenceWords.map((w) =>
      w.id === WORDS.reluctant.id ? { ...w, doneToday: true, previews: null } : w,
    ),
  },
};

/** New words: "candid" is the second of six. */
export const todayNewWords: TodayResponse = {
  ...baseToday,
  step: 'NEW_WORDS',
  progress: {
    ...baseToday.progress,
    reviewsDone: 14,
    reviewsLeft: 0,
    sentencesDone: 6,
    sentencesLeft: 0,
  },
  newWords: [
    WORDS.ubiquitous,
    WORDS.candid,
    WORDS.eloquent,
    WORDS.pragmatic,
    WORDS.scrutinize,
    WORDS.inevitable,
  ],
};

/** Everything done: the Done card with its practice button. */
export const todayDone: TodayResponse = {
  ...baseToday,
  step: 'DONE',
  progress: {
    reviewsDone: 0,
    reviewsLeft: 0,
    sentencesDone: 0,
    sentencesLeft: 0,
    newDone: 2,
    newLeft: 0,
  },
};

/** Today's studied words for practice. */
export const practice: PracticeResponse = {
  day: '2026-12-02',
  words: [WORDS.ubiquitous, WORDS.candid],
};

export const settings: SettingsResponse = {
  settings: {
    newWordsPerDay: 6,
    quizTimes: ['11:00', '15:00', '19:00'],
    timezone: 'Europe/London',
    dailyAiCallLimit: 40,
    quietHoursStart: '22:00',
    quietHoursEnd: '08:00',
    dailySuggestLimit: 100,
    nativeLanguage: 'tr',
    suggestTranslation: true,
    introRecallTarget: 2,
    leechThreshold: 4,
    queueOrder: 'FIFO',
    dailyReadingLimit: 3,
  },
  vapidPublicKey: 'BMockVapidPublicKeyForScreenshotsOnly',
  aiConfigured: true,
  dictionaryProvider: 'freedictionary',
};

const dto = (
  w: WordCard,
  status: WordDto['status'],
  dueInDays: number,
  extra: Partial<WordDto> = {},
): WordDto => ({
  ...w,
  confusableGroup: null,
  definitionSource: 'MANUAL',
  l1Mismatch: false,
  frequencyRank: null,
  isLeech: false,
  encounterCount: 0,
  status,
  state: status === 'QUEUED' ? 'NEW' : 'REVIEW',
  due: inDays(dueInDays),
  reps: status === 'QUEUED' ? 0 : 5,
  lapses: 0,
  stability: dueInDays,
  introducedAt: status === 'QUEUED' ? null : inDays(-20),
  learnedAt: status === 'LEARNED' ? inDays(-3) : null,
  createdAt: inDays(-30),
  ...extra,
});

export const wordList: WordListResponse = {
  words: [
    dto(WORDS.meticulous, 'LEARNING', 0, { definitionSource: 'DICTIONARY_AI' }),
    dto(WORDS.candid, 'LEARNING', 1),
    dto(WORDS.reluctant, 'LEARNING', 3),
    dto(WORDS.mitigate, 'LEARNING', 7),
    dto(WORDS.resilient, 'LEARNED', 24),
    dto(WORDS.ambiguous, 'LEARNED', 41),
    dto(WORDS.ubiquitous, 'QUEUED', 0),
    dto(WORDS.frugal, 'QUEUED', 0),
  ],
  counts: { queued: 42, learning: 62, learned: 24 },
};

export const usage: UsageResponse = {
  month: '2026-12',
  calls: 38,
  inputTokens: 28_400,
  outputTokens: 6_200,
  estimatedCostUsd: 0.012,
  byPurpose: {
    SENTENCE_FEEDBACK: {
      calls: 30,
      inputTokens: 22_000,
      outputTokens: 4_800,
      estimatedCostUsd: 0.0046,
    },
    WORD_SUGGEST: { calls: 8, inputTokens: 6_400, outputTokens: 1_400, estimatedCostUsd: 0.0013 },
    MNEMONIC: { calls: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
    READING: { calls: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
  },
  today: { calls: 3, limit: 40, suggestTerms: 12, suggestLimit: 100 },
  model: 'claude-haiku-5-5',
};

/** Word-suggest results by term (anything else: not found). */
export const SUGGESTIONS: Record<string, WordSuggestResult> = {
  lather: {
    term: 'lather',
    source: 'DICTIONARY_AI',
    suggestion: {
      term: 'lather',
      found: true,
      partOfSpeech: 'noun',
      definition: 'the white foam you get when soap is mixed with water',
      examples: [
        'She rubbed the soap until a thick lather covered her hands.',
        'This shampoo makes a rich lather.',
      ],
      note: 'work up a lather',
      senseNote: 'Uses the "soap foam" sense, not "a nervous state".',
      translation: 'köpük',
      confusableWith: ['ladder'],
      entryType: 'WORD',
      collocations: [],
      l1Mismatch: false,
      collocationNote: null,
      origin: null,
    },
    phonetic: '/ˈlæðɚ/',
    audioUrl: null,
    senses: [
      { partOfSpeech: 'noun', definition: 'Foam made by mixing soap and water.' },
      { partOfSpeech: 'noun', definition: 'A state of agitation or excitement.' },
      { partOfSpeech: 'verb', definition: 'To cover with lather.' },
    ],
    similar: [{ id: 'w-ladder', term: 'ladder', confusableGroup: null }],
  },
  tenacious: {
    term: 'tenacious',
    source: 'AI',
    suggestion: {
      term: 'tenacious',
      found: true,
      partOfSpeech: 'adjective',
      definition: 'not giving up easily; holding on firmly',
      examples: ['She was tenacious in her search for the truth.'],
      note: null,
      senseNote: null,
      translation: 'azimli, inatçı',
      confusableWith: [],
      entryType: 'WORD',
      collocations: [],
      l1Mismatch: false,
      collocationNote: null,
      origin: null,
    },
    phonetic: null,
    audioUrl: null,
    senses: [],
    similar: [],
  },
};
