import { expect, test, type Page, type Route } from '@playwright/test';
import type { TodayResponse } from '@lexi/shared';
import {
  NOW,
  SENTENCE_TEXT,
  WORDS,
  SUGGESTIONS,
  encounters,
  mnemonicOptions,
  practice,
  readingToday,
  retention,
  sourceTitles,
  sentenceFeedback,
  settings,
  todayCloze,
  todayCollocation,
  todayDone,
  todayDoneSuggest,
  todayIdiom,
  todayLeech,
  todayNewWords,
  todayReview,
  todaySentences,
  todayStart,
  usage,
  wordList,
} from './fixtures';

const DIR = 'screenshots';

interface MockOptions {
  today?: TodayResponse;
  signedIn?: boolean;
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** Answers every /api call from the fixtures; anything unexpected fails loudly. */
async function mockApi(page: Page, { today = todayStart, signedIn = true }: MockOptions = {}) {
  await page.clock.setFixedTime(NOW);
  // A function, not a glob: '**/api/**' would also catch Vite's /src/api/*.ts modules.
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request();
      const { pathname } = new URL(req.url());
      const key = `${req.method()} ${pathname}`;

      if (!signedIn) {
        return json(route, { error: { code: 'UNAUTHORIZED', message: 'Sign in first' } }, 401);
      }
      if (key === 'GET /api/auth/me') return json(route, { authenticated: true });
      if (key === 'GET /api/session/today') return json(route, today);
      if (key === 'GET /api/session/practice') return json(route, practice);
      if (key === 'GET /api/settings') return json(route, settings);
      if (key === 'GET /api/usage') return json(route, usage);
      if (key === 'GET /api/words') return json(route, wordList);
      if (key === 'GET /api/stats/retention') return json(route, retention);
      if (key === 'GET /api/words/source-titles') return json(route, sourceTitles);
      if (key === 'GET /api/reading/today') return json(route, readingToday);
      if (key === 'POST /api/reading/r-1/complete') {
        return json(route, {
          ...readingToday,
          passage: readingToday.passage && { ...readingToday.passage, completed: true },
        });
      }
      if (key === 'POST /api/ai/mnemonic') return json(route, mnemonicOptions);
      if (key.startsWith('GET /api/words/') && key.endsWith('/encounters')) {
        return json(route, encounters);
      }
      if (key === 'POST /api/ai/sentence-feedback') return json(route, sentenceFeedback);
      if (key === 'POST /api/words/check-bulk') {
        return json(route, {
          duplicates: [
            { term: 'frugal', matches: [{ id: 'w-frugal', term: 'frugal', status: 'QUEUED' }] },
          ],
        });
      }
      if (key === 'POST /api/ai/word-suggest') {
        const { terms } = req.postDataJSON() as { terms: string[] };
        return json(route, {
          remainingToday: 88,
          results: terms.map(
            (term) =>
              SUGGESTIONS[term] ?? {
                term,
                source: 'AI',
                suggestion: null,
                phonetic: null,
                audioUrl: null,
                senses: [],
                similar: [],
              },
          ),
        });
      }
      if (key === 'GET /api/words/check') return json(route, { duplicates: [] });
      if (key.startsWith('GET /api/quiz/')) return json(route, { word: WORDS.ubiquitous });
      if (key.startsWith('GET /api/words/')) {
        const id = decodeURIComponent(pathname.split('/').pop() ?? '');
        const word = wordList.words.find((w) => w.id === id);
        return word
          ? json(route, { word })
          : json(route, { error: { code: 'NOT_FOUND', message: 'Word not found' } }, 404);
      }
      return json(route, { error: { code: 'NOT_FOUND', message: `Not mocked: ${key}` } }, 404);
    },
  );
}

/**
 * A 390×844 viewport shot. `bottom` scrolls to the end first: full-page captures would
 * draw the sticky tab bar over the middle of the page.
 */
async function shot(page: Page, name: string, bottom = false) {
  await page.evaluate(() => document.fonts.ready);
  if (bottom) await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.screenshot({ path: `${DIR}/${name}.png`, animations: 'disabled' });
  if (bottom) await page.evaluate(() => window.scrollTo(0, 0));
}

test('1 Main', async ({ page }) => {
  await mockApi(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Start reviews' })).toBeVisible();
  await expect(page.getByText('Next quick quiz')).toBeVisible();
  await shot(page, '1-main');
});

test('2 Review (revealed)', async ({ page }) => {
  await mockApi(page, { today: todayReview });
  await page.goto('/session');
  await expect(page.getByText('3 of 14')).toBeVisible();
  await shot(page, '2-review');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.getByText('How well did you recall it?')).toBeVisible();
  await shot(page, '2-review-revealed');
});

test('3 Cloze (checked)', async ({ page }) => {
  await mockApi(page, { today: todayCloze });
  await page.goto('/session');
  await page.getByLabel('Your answer').fill('mitigate');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Correct')).toBeVisible();
  await shot(page, '3-cloze-checked');
});

test('4 Sentence (AI feedback)', async ({ page }) => {
  await mockApi(page, { today: todaySentences });
  await page.goto('/session');
  await expect(page.getByText('word 4 of 6')).toBeVisible();
  await page.getByLabel('Your sentence').fill(SENTENCE_TEXT);
  await shot(page, '4-sentence');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText('Rated Hard · next review in 3 days')).toBeVisible();
  await shot(page, '4-sentence-feedback');
  await shot(page, '4-sentence-feedback-bottom', true);
});

test('5 New word + quick recall', async ({ page }) => {
  await mockApi(page, { today: todayNewWords });
  await page.goto('/session');
  await page.getByRole('button', { name: 'Next word' }).click();
  await expect(page.getByText('2 of 6')).toBeVisible();
  await shot(page, '5-new-word');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Next word' }).click();
  await page.getByRole('button', { name: 'Start quick recall' }).click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.getByRole('button', { name: 'Knew it' })).toBeVisible();
  await shot(page, '5-new-word-recall');
});

test('Practice after the day is done (repeatable)', async ({ page }) => {
  await mockApi(page, { today: todayDone });
  await page.goto('/');
  await expect(page.getByText('Done for today.')).toBeVisible();
  await page.getByRole('link', { name: "Practice today's words" }).click();
  for (let round = 1; round <= 2; round++) {
    await expect(page.getByText(`Round ${round} · 2 left`)).toBeVisible();
    // Miss the first word once: it comes back at the end of the round.
    await page.getByRole('button', { name: 'Show answer' }).click();
    await page.getByRole('button', { name: 'Not yet' }).click();
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Show answer' }).click();
      await page.getByRole('button', { name: 'Knew it' }).click();
    }
    await expect(page.getByText(`Round ${round} done`)).toBeVisible();
    await expect(page.getByText('1 of 2 words on the first try.')).toBeVisible();
    if (round === 1) await shot(page, 'practice-done');
    if (round === 1) await page.getByRole('button', { name: 'Practice again' }).click();
  }
});

test('6 Add word', async ({ page }) => {
  await mockApi(page);
  await page.goto('/add');
  await expect(page.getByText('42 in queue')).toBeVisible();
  await shot(page, '6-add-word');
  await shot(page, '6-add-word-bottom', true);
  await page.getByRole('button', { name: 'Bulk paste' }).click();
  await shot(page, '6-add-bulk');
  await page
    .getByRole('textbox')
    .fill(
      'frugal | careful with money | He lives a frugal life.\n' +
        'deter | to discourage from acting | High prices deter buyers.\n' +
        'tenacious | holding firmly to a purpose',
    );
  await page.getByRole('button', { name: 'Preview & add' }).click();
  await expect(page.getByText('Already added')).toBeVisible();
  await shot(page, '6-add-bulk-preview');
});

test('7 Words', async ({ page }) => {
  await mockApi(page);
  await page.goto('/words');
  await expect(page.getByText('128 total')).toBeVisible();
  await expect(page.getByText('Haiku 5.5')).toBeVisible();
  await shot(page, '7-words');
  await shot(page, '7-words-bottom', true);
  await page.getByRole('button', { name: /meticulous/ }).click();
  await expect(page.getByRole('button', { name: 'Delete' })).toBeVisible();
  await shot(page, '7-words-expanded');
});

test('8 Quiz (revealed)', async ({ page }) => {
  await mockApi(page);
  await page.goto('/quiz/w-ubiquitous');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.getByText('Quiz answers are only logged')).toBeVisible();
  await shot(page, '8-quiz');
});

test('Settings, edit word, login (no mockup)', async ({ page }) => {
  await mockApi(page);
  await page.goto('/settings');
  await expect(page.getByLabel('New words per day')).toHaveValue('6');
  await shot(page, '9-settings');
  await shot(page, '9-settings-bottom', true);
  await page.goto('/words/w-candid/edit');
  await expect(page.getByLabel('Word', { exact: true })).toHaveValue('candid');
  await shot(page, '9-edit-word');

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await mockApi(page, { signedIn: false });
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await shot(page, '9-login');
});

test('10 Suggest (single word)', async ({ page }) => {
  await mockApi(page);
  await page.goto('/add');
  await page.getByLabel('Word', { exact: true }).fill('lather');
  await shot(page, '10-suggest-before');
  await page.getByRole('button', { name: 'Suggest' }).click();
  await expect(page.getByLabel('Turkish meaning (optional)')).toHaveValue('köpük');
  await shot(page, '10-suggest-filled');
  await shot(page, '10-suggest-filled-bottom', true);
});

test('11 Bulk paste: fill missing', async ({ page }) => {
  await mockApi(page);
  await page.goto('/add');
  await page.getByRole('button', { name: 'Bulk paste' }).click();
  await page
    .getByRole('textbox')
    .fill('frugal | careful with money | He lives a frugal life. | tutumlu\nlather\ntenacious');
  await page.getByRole('button', { name: 'Preview & add' }).click();
  await expect(page.getByRole('button', { name: 'Fill missing (2)' })).toBeVisible();
  await shot(page, '11-bulk-before-fill');
  await page.getByRole('button', { name: 'Fill missing (2)' }).click();
  await expect(page.getByLabel('Meaning of tenacious (TR)')).toHaveValue('azimli, inatçı');
  await shot(page, '11-bulk-filled');
  await shot(page, '11-bulk-filled-bottom', true);
});

// --- v1.2 --------------------------------------------------------------------

test('12 New word: More expanded', async ({ page }) => {
  await mockApi(page, { today: todayNewWords });
  await page.goto('/session');
  await page.getByRole('button', { name: 'Next word' }).click();
  await expect(page.getByText('2 of 6')).toBeVisible();
  await page.getByRole('button', { name: /More/ }).click();
  await expect(page.getByText('candid feedback', { exact: true })).toBeVisible();
  await shot(page, '12-new-word-more');
  await shot(page, '12-new-word-more-bottom', true);
});

test('13 Collocation cloze and idiom production', async ({ page }) => {
  await mockApi(page, { today: todayCollocation });
  await page.goto('/session');
  await expect(page.getByText('Complete the phrase')).toBeVisible();
  await shot(page, '13-collocation-cloze');
  await page.getByLabel('Your answer').fill('feedback');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Correct')).toBeVisible();
  await shot(page, '13-collocation-cloze-checked');

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await mockApi(page, { today: todayIdiom });
  await page.goto('/session');
  await page.getByLabel('Your answer').fill('plunge');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Correct')).toBeVisible();
  await shot(page, '13-idiom-checked');
});

test('14 Leech banner and memory hints', async ({ page }) => {
  await mockApi(page, { today: todayLeech });
  await page.goto('/session');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.getByText('This word keeps slipping — add a memory hint?')).toBeVisible();
  await shot(page, '14-leech-banner', true);
  await page.getByRole('button', { name: 'Suggest hints' }).click();
  await expect(page.getByText(/bad LUCK/)).toBeVisible();
  await shot(page, '14-leech-hints', true);
});

test('15 Done: new-words suggestion and reading', async ({ page }) => {
  await mockApi(page, { today: todayDoneSuggest });
  await page.goto('/');
  await expect(page.getByText('You could raise new words to 8.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Today's reading/ })).toBeVisible();
  await shot(page, '15-done-suggestion');
  await shot(page, '15-done-suggestion-bottom', true);
});

test('16 Daily reading', async ({ page }) => {
  await mockApi(page);
  await page.goto('/reading');
  await expect(page.getByText('The Lost Umbrella')).toBeVisible();
  await page.getByRole('button', { name: 'candid' }).click();
  await expect(page.getByRole('note')).toBeVisible();
  await shot(page, '16-reading');
  await page.getByRole('button', { name: 'She did not want to leave' }).click();
  await page.getByRole('button', { name: 'rude and loud' }).click();
  await shot(page, '16-reading-questions', true);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText(/logged as seen in reading/)).toBeVisible();
  await shot(page, '16-reading-done', true);
});

test('17 Words: retention, filters, detail with hint and encounters', async ({ page }) => {
  await mockApi(page);
  await page.goto('/words');
  await expect(page.getByText('Retention · last 30 days')).toBeVisible();
  await expect(page.getByText('87%')).toBeVisible();
  await shot(page, '17-words-v12');
  await page.getByRole('button', { name: /meticulous/ }).click();
  await expect(page.getByText('Seen 2× outside reviews')).toBeVisible();
  await shot(page, '17-words-detail');
  await page.getByRole('button', { name: 'Delete' }).scrollIntoViewIfNeeded();
  await shot(page, '17-words-detail-lower');
  await page.getByRole('button', { name: 'I met it again' }).click();
  await expect(page.getByText('Where did you meet “meticulous”?')).toBeVisible();
  await page.getByText('Where did you meet “meticulous”?').scrollIntoViewIfNeeded();
  await shot(page, '17-words-met-again');
});

test('18 Add word: where did you find it', async ({ page }) => {
  await mockApi(page);
  await page.goto('/add');
  await page.getByLabel('Word', { exact: true }).fill('take the plunge');
  await page.getByLabel('Type').selectOption('IDIOM');
  await page.getByRole('button', { name: /Where did you find it\?/ }).click();
  await page.getByLabel('Title').fill('Succession');
  await page.getByText('Where did you find it?').scrollIntoViewIfNeeded();
  await shot(page, '18-add-source');
  await shot(page, '18-add-source-bottom', true);
});
