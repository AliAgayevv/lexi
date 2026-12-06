/**
 * Seeds ~20 sample words for local testing.
 *
 *   npm run db:seed                       # 20 words in the queue (skips if words exist)
 *   npm run db:seed -- --demo --reset     # wipe words, then create a mid-course state:
 *                                         #   6 words with review history due today,
 *                                         #   4 words introduced yesterday (sentence task),
 *                                         #   10 words in the queue
 */
import { normalizeGroup, normalizeTerm, type Rating } from '@lexi/shared';
import { frequencyRankOf } from '@lexi/shared/frequency';
import { prisma } from '../src/lib/prisma.js';
import { dayToDb, localDay } from '../src/domain/dates.js';
import { applyRating, createScheduler, emptyCard } from '../src/domain/scheduler.js';
import { getSettings } from '../src/services/settingsService.js';

interface SeedWord {
  term: string;
  partOfSpeech: string;
  definition: string;
  examples: string[];
  confusableGroup?: string;
}

const WORDS: SeedWord[] = [
  {
    term: 'meticulous',
    partOfSpeech: 'adjective',
    definition: 'showing great attention to detail; very careful and precise',
    examples: [
      'She kept meticulous records of every expense.',
      'The repair was done with meticulous care.',
    ],
  },
  {
    term: 'wary',
    partOfSpeech: 'adjective',
    definition: 'feeling cautious about possible dangers or problems',
    examples: ['Be wary of offers that sound too good to be true.'],
  },
  {
    term: 'diligent',
    partOfSpeech: 'adjective',
    definition: 'showing steady care and effort in your work or duties',
    examples: ['A diligent student reviews her notes every day.'],
  },
  {
    term: 'candid',
    partOfSpeech: 'adjective',
    definition: 'truthful and straightforward; frank',
    examples: ['Thank you for your candid feedback.'],
  },
  {
    term: 'mitigate',
    partOfSpeech: 'verb',
    definition: 'to make something bad less severe or serious',
    examples: ['Planting trees can help mitigate the heat in cities.'],
  },
  {
    term: 'scrutinize',
    partOfSpeech: 'verb',
    definition: 'to examine something closely and thoroughly',
    examples: ['The editor scrutinized every sentence of the report.'],
  },
  {
    term: 'resilient',
    partOfSpeech: 'adjective',
    definition: 'able to recover quickly from difficulties',
    examples: ['Children are often more resilient than we think.'],
  },
  {
    term: 'ubiquitous',
    partOfSpeech: 'adjective',
    definition: 'present or found everywhere',
    examples: ['Smartphones have become ubiquitous in daily life.'],
  },
  {
    term: 'pragmatic',
    partOfSpeech: 'adjective',
    definition: 'dealing with problems sensibly and realistically',
    examples: ['We need a pragmatic solution, not a perfect one.'],
  },
  {
    term: 'tedious',
    partOfSpeech: 'adjective',
    definition: 'too long, slow, or dull; tiresome',
    examples: ['Filling in the forms was a tedious task.'],
  },
  {
    term: 'reluctant',
    partOfSpeech: 'adjective',
    definition: 'unwilling to do something and therefore slow to do it',
    examples: ['He was reluctant to admit his mistake.'],
    confusableGroup: 'reluctant/hesitant',
  },
  {
    term: 'hesitant',
    partOfSpeech: 'adjective',
    definition: 'unsure or slow in acting or speaking because of doubt',
    examples: ['She gave a hesitant smile before answering.'],
    confusableGroup: 'reluctant/hesitant',
  },
  {
    term: 'ambiguous',
    partOfSpeech: 'adjective',
    definition: 'open to more than one interpretation; not clear',
    examples: ['The ending of the film is deliberately ambiguous.'],
    confusableGroup: 'ambiguous/ambivalent',
  },
  {
    term: 'ambivalent',
    partOfSpeech: 'adjective',
    definition: 'having mixed feelings about something or someone',
    examples: ['I feel ambivalent about moving to a new city.'],
    confusableGroup: 'ambiguous/ambivalent',
  },
  {
    term: 'affect',
    partOfSpeech: 'verb',
    definition: 'to have an influence on someone or something',
    examples: ['Lack of sleep can affect your concentration.'],
    confusableGroup: 'affect/effect',
  },
  {
    term: 'effect',
    partOfSpeech: 'noun',
    definition: 'a change that is the result of an action or cause',
    examples: ['The new law had little effect on prices.'],
    confusableGroup: 'affect/effect',
  },
  {
    term: 'elaborate',
    partOfSpeech: 'verb',
    definition: 'to add more detail to something you have said',
    examples: ['Could you elaborate on your plan?'],
  },
  {
    term: 'inevitable',
    partOfSpeech: 'adjective',
    definition: 'certain to happen; impossible to avoid',
    examples: ['Some mistakes are inevitable when you learn a language.'],
  },
  {
    term: 'coherent',
    partOfSpeech: 'adjective',
    definition: 'logical and consistent, so it is easy to understand',
    examples: ['She gave a clear and coherent explanation.'],
  },
  {
    term: 'deter',
    partOfSpeech: 'verb',
    definition: 'to make someone decide not to do something',
    examples: ['High prices deter many people from buying a house.'],
  },
];

const args = new Set(process.argv.slice(2));
const DAY = 86_400_000;

async function main() {
  const settings = await getSettings();
  const existing = await prisma.word.count();

  if (args.has('--reset')) {
    await prisma.$transaction([
      prisma.reviewLog.deleteMany(),
      prisma.sentenceAttempt.deleteMany(),
      prisma.quizPush.deleteMany(),
      prisma.word.deleteMany(),
      prisma.dailySession.deleteMany(),
    ]);
  } else if (existing > 0) {
    console.log(
      `Database already has ${existing} words; nothing to do (use --reset to start over).`,
    );
    return;
  }

  const base = Date.now() - WORDS.length;
  for (const [i, w] of WORDS.entries()) {
    await prisma.word.create({
      data: {
        term: w.term,
        termNormalized: normalizeTerm(w.term),
        definition: w.definition,
        examples: w.examples,
        partOfSpeech: w.partOfSpeech,
        confusableGroup: normalizeGroup(w.confusableGroup),
        frequencyRank: frequencyRankOf(w.term, 'WORD'),
        queuedAt: new Date(base + i),
      },
    });
  }

  if (args.has('--demo')) await seedDemoHistory(settings.timezone);
  console.log(`Seeded ${WORDS.length} words${args.has('--demo') ? ' with demo history' : ''}.`);
}

/** Puts the first 10 words into a realistic mid-course state (see the header comment). */
async function seedDemoHistory(timezone: string) {
  const scheduler = await createScheduler();
  const now = new Date();
  const words = await prisma.word.findMany({ orderBy: { queuedAt: 'asc' }, take: 10 });

  // 6 words: introduced 10 days ago, reviewed with a few ratings, due today.
  for (const [i, word] of words.slice(0, 6).entries()) {
    const introducedAt = new Date(now.getTime() - 10 * DAY);
    let card = emptyCard(introducedAt);
    let at = new Date(introducedAt.getTime() + DAY);
    const ratings: Rating[] = i % 3 === 0 ? ['GOOD', 'AGAIN'] : ['GOOD', 'GOOD'];
    for (const rating of ratings) {
      card = applyRating(scheduler, word.id, card, rating, at);
      await prisma.reviewLog.create({
        data: {
          wordId: word.id,
          rating,
          format: 'RECOGNITION',
          source: 'SESSION',
          reviewedAt: at,
          reviewDay: dayToDb(localDay(at, timezone)),
          scheduled: true,
        },
      });
      at = new Date(Math.min(card.due.getTime(), now.getTime() - DAY));
    }
    await prisma.word.update({
      where: { id: word.id },
      data: {
        ...card,
        due: new Date(now.getTime() - (i + 1) * 3_600_000),
        status: 'LEARNING',
        introducedAt,
      },
    });
  }

  // 4 words: introduced yesterday → today's sentence task.
  for (const word of words.slice(6, 10)) {
    await prisma.word.update({
      where: { id: word.id },
      data: {
        status: 'LEARNING',
        introducedAt: new Date(now.getTime() - DAY),
        due: new Date(now.getTime() - DAY),
      },
    });
  }
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
