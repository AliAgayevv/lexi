import type {
  EncountersResponse,
  MnemonicSuggestResponse,
  PracticeResponse,
  ReadingTodayResponse,
  RetentionResponse,
  SourceTitlesResponse,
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
  extra: Partial<WordCard> = {},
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
  ...extra,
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
    {
      collocations: ['candid feedback', 'candid photo', 'to be candid'],
      collocationNote: '“candid” is honest, not “samimi” (warm, friendly)',
      sourceType: 'SERIES',
      sourceTitle: 'Succession',
      contextSentence: "I'll be candid with you: the deal is dead.",
    },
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
  takeThePlunge: card(
    'w-plunge',
    'take the plunge',
    'to finally decide to do something important or risky',
    ['After years of renting, they took the plunge and bought a house.'],
    'idiom',
    null,
    {
      entryType: 'IDIOM',
      origin: 'from diving: jumping into cold water after hesitating on the edge',
    },
  ),
  makeADecision: card(
    'w-decision',
    'make a decision',
    'to choose what to do after thinking about it',
    ['We need to make a decision by Friday.'],
    'phrase',
    null,
    { entryType: 'COLLOCATION', collocationNote: 'make a decision — not “do a decision”' },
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

/** Done, with a suggestion to raise new words per day. */
export const todayDoneSuggest: TodayResponse = {
  ...todayDone,
  progress: { ...todayDone.progress, reviewsDone: 18, sentencesDone: 6, newDone: 6 },
  newWordSuggestion: {
    direction: 'RAISE',
    from: 6,
    to: 8,
    minutes: 12,
    retentionPercent: 91,
    message: 'Your reviews take about 12 min a day. You could raise new words to 8.',
  },
};

/** A stubborn word: the leech banner after the answer. */
export const todayLeech: TodayResponse = {
  ...todayReview,
  reviews: [
    {
      word: WORDS.reluctant,
      format: 'RECOGNITION',
      cloze: null,
      phrase: null,
      leech: 'BANNER',
      isRetry: false,
      previews: PREVIEWS,
    },
  ],
};

/** "Complete the phrase": the collocation partner is blanked. */
export const todayCollocation: TodayResponse = {
  ...baseToday,
  progress: { ...baseToday.progress, reviewsDone: 10, reviewsLeft: 4 },
  reviews: [
    {
      word: WORDS.candid,
      format: 'COLLOCATION_CLOZE',
      cloze: {
        text: 'Thanks for the candid _____ on my draft.',
        answer: 'feedback',
        accepted: ['feedback'],
      },
      phrase: null,
      leech: null,
      isRetry: false,
      previews: PREVIEWS,
    },
  ],
};

/** Production of a multi-word entry: the rarest word is blanked. */
export const todayIdiom: TodayResponse = {
  ...baseToday,
  progress: { ...baseToday.progress, reviewsDone: 11, reviewsLeft: 3 },
  reviews: [
    {
      word: WORDS.takeThePlunge,
      format: 'PRODUCTION',
      cloze: null,
      phrase: { text: 'take the _____', answer: 'plunge', accepted: ['plunge'] },
      leech: null,
      isRetry: false,
      previews: PREVIEWS,
    },
  ],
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
    dto(WORDS.meticulous, 'LEARNING', 0, {
      definitionSource: 'DICTIONARY_AI',
      frequencyRank: 9_840,
      isLeech: true,
      lapses: 5,
      mnemonic: 'meti-CULOUS → “calculus”: you check every step of a calculus problem',
      encounterCount: 2,
      sourceType: 'BOOK',
      sourceTitle: 'The Remains of the Day',
      contextSentence: 'He was meticulous about the silver, polishing each spoon twice.',
    }),
    dto(WORDS.candid, 'LEARNING', 1, { frequencyRank: 7_120, encounterCount: 1 }),
    dto(WORDS.takeThePlunge, 'LEARNING', 2, { frequencyRank: null }),
    dto(WORDS.reluctant, 'LEARNING', 3, { frequencyRank: 4_310 }),
    dto(WORDS.makeADecision, 'LEARNING', 5, { frequencyRank: 1_204 }),
    dto(WORDS.mitigate, 'LEARNING', 7, { frequencyRank: 11_500 }),
    dto(WORDS.resilient, 'LEARNED', 24, { frequencyRank: 8_900 }),
    dto(WORDS.ambiguous, 'LEARNED', 41, { frequencyRank: 6_050 }),
    dto(WORDS.ubiquitous, 'QUEUED', 0, { frequencyRank: 15_200 }),
    dto(WORDS.frugal, 'QUEUED', 0, { frequencyRank: 16_800 }),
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

export const retention: RetentionResponse = {
  windowDays: 30,
  reviews: 214,
  passed: 186,
  retention: 186 / 214,
  target: 0.9,
};

export const sourceTitles: SourceTitlesResponse = {
  recent: ['Succession', 'The Remains of the Day'],
  all: ['Succession', 'The Remains of the Day', 'The Economist'],
};

export const encounters: EncountersResponse = {
  count: 2,
  encounters: [
    {
      id: 'e2',
      kind: 'READING',
      sourceTitle: 'The Lost Umbrella',
      contextSentence: null,
      createdAt: inDays(-1),
    },
    {
      id: 'e1',
      kind: 'WILD',
      sourceTitle: 'The Economist',
      contextSentence: 'Regulators were meticulous in checking the accounts.',
      createdAt: inDays(-6),
    },
  ],
};

export const mnemonicOptions: MnemonicSuggestResponse = {
  remainingToday: 87,
  options: [
    { kind: 'PARTS', text: 're- (back) + luct (struggle): you struggle back, not wanting to go' },
    { kind: 'KEYWORD', text: '“rel-UCK-tant” — bad LUCK makes you reluctant to try again' },
  ],
};

const READING_TEXT = [
  'Mia was reluctant to leave the café. The rain outside was heavy, and she had forgotten her umbrella at the office again. She looked at the people running past the window and decided to wait a little longer.',
  'An old man at the next table smiled at her. "To be candid," he said, "this rain will not stop before evening." He offered her his own umbrella. Mia was a little wary at first, but he was friendly and patient, and he explained that he lived just around the corner.',
  'She thanked him and promised to bring it back the next day. On the way home she thought about how small kindness can change a grey afternoon. The next morning she returned the umbrella with a box of cakes, and the old man laughed.',
];

export const readingToday: ReadingTodayResponse = {
  available: true,
  remainingToday: 2,
  aiConfigured: true,
  passage: {
    id: 'r-1',
    day: '2026-12-02',
    topic: 'a rainy day at home',
    completed: false,
    createdAt: NOW.toISOString(),
    title: 'The Lost Umbrella',
    paragraphs: READING_TEXT,
    targets: [
      {
        wordId: WORDS.reluctant.id,
        term: 'reluctant',
        definition: WORDS.reluctant.definition,
        translation: 'isteksiz',
        surfaceForms: ['reluctant'],
        found: true,
      },
      {
        wordId: WORDS.candid.id,
        term: 'candid',
        definition: WORDS.candid.definition,
        translation: 'açık sözlü',
        surfaceForms: ['candid'],
        found: true,
      },
      {
        wordId: 'w-wary',
        term: 'wary',
        definition: 'feeling or showing caution about possible dangers',
        translation: 'temkinli',
        surfaceForms: ['wary'],
        found: true,
      },
    ],
    questions: [
      {
        question: 'Mia was “reluctant” to leave. What does that mean here?',
        options: ['She did not want to leave', 'She was in a hurry', 'She was angry'],
        answerIndex: 0,
      },
      {
        question: 'The old man spoke in a “candid” way. He was…',
        options: ['shy and quiet', 'honest and direct', 'rude and loud'],
        answerIndex: 1,
      },
    ],
  },
};
