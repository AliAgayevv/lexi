# Lexi

A minimalist vocabulary app for one person, built on how memory actually works:
active recall, FSRS spaced repetition, successive relearning, production practice
and writing your own sentences with AI feedback.

## How a day works

The **Today** page walks through four steps. It is resumable: reload or come back
later and it continues where you left off.

1. **Reviews**: cards that are due today. A word starts as recognition (see the word,
   recall the meaning) and moves to production and cloze (see the meaning, type the
   word) as it gets stronger. There is no "skip". A card you rate **Again** comes back
   at the end of the session.
2. **Sentences**: words introduced on an earlier day get their first real test. You
   write your own sentence with each word, or one paragraph with all of them. The AI
   judges every word (`CORRECT` / `MINOR_ISSUES` / `INCORRECT`), and that verdict
   becomes the FSRS rating (`GOOD` / `HARD` / `AGAIN`). The overall verdict is only
   shown to you. If AI is off, over its limit or failing, you rate yourself.
3. **New words**: study a few words from the queue (definition, one example, the
   meaning in your language; collocations, more examples and notes sit under **More**),
   then a quick recall round. Each word needs `introRecallTarget` correct answers
   (Settings, 1–4, default 2); a word comes back with at least 2 other cards in between,
   at most 4 times. These answers are logged as `INTRO_RECALL` and never touch FSRS.
   Words in the same _confusable group_ (e.g. `affect/effect`) are never introduced
   on the same day.
4. **Done**. It may suggest raising or lowering new words per day (see below), and
   offers **Today's reading**.

### Collocations, idioms and where you found a word

- Entries are `WORD`, `COLLOCATION` or `IDIOM`. Multi-word answers are checked per word
  (one typo per word of 5+ letters); production and cloze blank the rarest content word.
- A word can have up to 3 collocations (`make a decision`) and a short note when your
  language says it differently. Words with collocations also get **Complete the phrase**
  cards (`COLLOCATION_CLOZE`), which blank the partner word, in rotation with the others.
  Idioms can have an `origin` (the literal image), shown on the card back.
- **Where did you find it?** (optional): source type, title and the original sentence.
  Bulk paste takes the title as a 5th column (`word | definition | example | turkish |
source title`). The word list filters by type and by source title.
- **I met it again** (word detail, or the duplicate warning on Add) logs an encounter,
  optionally with title and sentence; word detail shows "Seen N× outside reviews".
  Encounters never change the schedule.

### Stubborn words (leeches)

A word with `lapses >= leechThreshold` (Settings, default 4) is a leech. After its answer
the card says "This word keeps slipping — add a memory hint?": **Suggest hints** (one
`MNEMONIC` call, 2 options, counts toward the daily suggest limit), **Write my own**, or
**Not now** (asks again after the next lapse). The hint (≤ 200 characters) shows on the
card back after the reveal while the word is a leech, and in word detail. If a saved hint
is followed by 2 more lapses, a small "Hint not helping? Edit it" link replaces the banner.
Leech status is kept until the word is moved back to the queue.

### Retention and the new-words suggestion

The Words page shows **true retention** for the last 30 days: the share of reviews not
rated Again, counting only a word's first `SESSION` / `SENTENCE_TASK` rating of a day and
only at least a day after its previous review (quiz answers, intro recall and same-day
retries never count). Below 30 such reviews it says "Not enough data yet". The target is
the scheduler's desired retention (90%).

On the Done screen Lexi may suggest +2 new words per day (max 15) when reviews take under
20 min a day on average (last 7 days with reviews, each answer capped at 60 s), retention
is at least target − 3 pp and the backlog guard did not trigger; or −2 (min 3) when they
take over 30 min or retention is below target − 5 pp. It changes nothing until you press
**Apply**; **Apply** and **Not now** both hide it for 7 days.

### Daily mini reading

After the session, **Today's reading** asks the AI (`READING`) for a 120–180 word text on
an everyday topic using 3–8 of your words (introduced in the last 14 days or due within 3
days, least stable first). Fewer than 3 → no reading. Each word must appear in the text;
if one is missing it generates once more, then shows the text anyway, underlining only the
words that appear. Tap an underlined word for its meaning; **Listen** reads the text
aloud; 2 questions check the meaning. **Done** logs a `READING` encounter per word
(idempotent). `dailyReadingLimit` (default 3) counts texts, **New text** included.

A word becomes **Learned** after correct recall on at least 3 different days.

### Scheduling rules

| Rule                                                                                                                                          | Why                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Only the **first** rating of a card per day updates FSRS. Later ratings that day (retries) are only logged.                                   | FSRS models one review per day; same-day retries would distort stability.          |
| The quick recall round on the day a word is introduced produces **no** FSRS rating. The word stays `New` until the next day's sentence task.  | Its first FSRS rating should measure retention after sleep, not short-term memory. |
| Words in today's sentence task are left out of today's reviews.                                                                               | One test per word per day.                                                         |
| Quiz notification answers are logged only: they do not update FSRS and do not count toward Learned.                                           | They are a nudge, not a scheduled review.                                          |
| Typed answers: words of 4 letters or fewer must be exact. For 5+ letters, one typo (Levenshtein ≤ 1) is accepted as `HARD` instead of `GOOD`. | Short words have no room for typos.                                                |
| Backlog guard: more than 50 due → at most 3 new words; more than 100 due → no new words.                                                      | Clear the backlog first.                                                           |

Rating buttons show when the card would come back for each rating. The server computes
this with ts-fsrs `scheduler.preview()` (the non-deprecated form of `repeat()`) from the
same card state `applyRating` uses, and sends it as `previews` on each review card and
sentence word. A card that already had its first rating today gets `previews: null`, and
the app labels further ratings as practice ("doesn't change your schedule"). A sentence
rewrite after feedback is practice too: it uses an AI call (it counts toward the daily
limit) but does not change FSRS.

The scheduler is `ts-fsrs` using **FSRS-6** with `enable_short_term: false` and fuzz.
FSRS-6 is used on purpose: ts-fsrs 6 defaults to FSRS-7, which schedules fractional
days (an `Again` comes back in minutes). That does not fit a once-a-day app, where
`Again` should mean "tomorrow".

## Stack

npm workspaces monorepo:

```
apps/server      Express 5 · Prisma 7 (Postgres, @prisma/adapter-pg) · zod · ts-fsrs ·
                 web-push · node-cron · @anthropic-ai/sdk · pino
apps/client      React 19 · Vite · React Router · TanStack Query · Tailwind 4 ·
                 vite-plugin-pwa (installable, offline shell, push)
packages/shared  zod schemas, enums and pure domain functions shared by both
```

Everything is strict TypeScript (no `any`). The domain logic (scheduling, queue
building, graduation, answer checking, cloze, quiz eligibility, cost estimate) is
written as pure functions with Vitest tests next to them.

## Requirements

- Node 24+ (developed on Node 26) and npm 11+
- PostgreSQL 15+. A `docker-compose.yml` with Postgres 17 is included.

## Setup

```bash
npm install
cp .env.example .env          # then edit: APP_PASSWORD, JWT_SECRET at minimum
npm run db:up                 # Postgres in Docker (or set DATABASE_URL to your own)
npm run db:migrate            # create tables + generate the Prisma client
npm run db:seed               # 20 sample words in the queue
npm run dev                   # server :3000 + client :5173
```

Open http://localhost:5173 and sign in with `APP_PASSWORD`. Vite proxies `/api` to the
server.

**npm install scripts.** npm 11 runs only the install scripts you approve. The approved
ones are listed in the root `package.json` under `allowScripts` (`prisma`,
`@prisma/engines`, `esbuild`). If npm warns about another package after an upgrade,
check it and then run `npm install-scripts approve <name>`. `fsevents` (macOS file
watching) is not approved. Its fallback works fine.

### Seed options

```bash
npm run db:seed -- --reset           # delete all data first
npm run db:seed -- --demo --reset    # demo state: 6 cards due today, 4 words waiting
                                     # for the sentence task, 10 in the queue
```

Prisma 7 no longer seeds automatically after `migrate dev`, so run the seed yourself.

## Environment variables

All variables live in the repo-root `.env`. The server loads it explicitly
(`apps/server/src/config/env.ts`) and validates it with zod at startup. Prisma CLI
commands load it through `apps/server/prisma.config.ts`.

| Variable                                               | Default                 | Purpose                                                                     |
| ------------------------------------------------------ | ----------------------- | --------------------------------------------------------------------------- |
| `NODE_ENV`                                             | `development`           | `production` turns on secure cookies and HTTPS-only CSP.                    |
| `PORT`                                                 | `3000`                  | HTTP port.                                                                  |
| `HOST`                                                 | `127.0.0.1`             | Bind address. Keep it local behind a reverse proxy.                         |
| `LOG_LEVEL`                                            | `info`                  | pino level. Development uses pretty logs.                                   |
| `CLIENT_ORIGIN`                                        | `http://localhost:5173` | CORS origin. In production, the public https URL.                           |
| `SERVE_CLIENT`                                         | `false`                 | Serve `apps/client/dist` from the Node server (production).                 |
| `DATABASE_URL`                                         | —                       | Postgres connection string.                                                 |
| `APP_PASSWORD`                                         | —                       | The single password that unlocks the app.                                   |
| `JWT_SECRET`                                           | —                       | At least 32 chars. `openssl rand -base64 48`                                |
| `COOKIE_SECURE`                                        | `true` in production    | Cookie `Secure` flag. Keep `false` for plain-http dev.                      |
| `ANTHROPIC_API_KEY`                                    | empty                   | Empty = AI feedback off (self-rating fallback).                             |
| `AI_MODEL`                                             | `claude-haiku-5-5`      | Model for sentence feedback.                                                |
| `AI_INPUT_PRICE_PER_MTOK` / `AI_OUTPUT_PRICE_PER_MTOK` | `0.10` / `0.50`         | USD per million tokens, only for the cost estimate shown on the Words page. |
| `AI_TIMEOUT_MS`                                        | `20000`                 | Total time budget for one feedback request, including the retry.            |
| `AI_ENABLED`                                           | `true`                  | `false` turns all AI off even with a key (self-rating; no "Suggest").       |
| `DICTIONARY_PROVIDER`                                  | `freedictionary`        | `none` turns the dictionary off (suggestions are then AI-only).             |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`               | empty                   | Web Push keys. Empty = push off.                                            |
| `VAPID_SUBJECT`                                        | —                       | `mailto:` or `https:` contact for push services.                            |
| `DEFAULT_TIMEZONE`                                     | `Asia/Baku`             | Initial timezone (changeable in Settings).                                  |

The daily new-word count, quiz times, quiet hours, timezone, daily AI limits, your
language and whether to suggest a meaning in it are changed in the app (**Settings**)
and stored in the database.

## AI sentence feedback

`POST /api/ai/sentence-feedback` calls Claude Haiku 5.5 through the official SDK
(`messages.parse`):

- `thinking: {type: "disabled"}`, `output_config.effort: "low"`, structured output via
  `output_config.format` (`zodOutputFormat`), `max_tokens: 1000`. No `temperature`:
  Haiku 5.5 rejects sampling parameters.
- The result is checked again with zod. A `max_tokens` stop, invalid output or a missing
  word counts as a failure and is **retried once** within `AI_TIMEOUT_MS`. A refusal is
  not retried. After that, the app asks you to rate yourself.
- What you write is put inside a delimited `<learner_text>` block and treated as data.
- Every API call, retries included, is stored as an `AiCall` row (purpose, model,
  tokens, success). The daily limit counts these rows; the Words page shows this
  month's calls per purpose, tokens and estimated cost.

## Word suggestions and the dictionary

On **Add words**, "Suggest" (next to the Word field; hidden when AI is off) fills the
definition, part of speech, one or two examples, a note, the meaning in your language,
the IPA and a recording. Nothing is saved until you press "Add to queue". In bulk paste,
lines with just a word get **Fill missing**, which fills them in an editable preview.

`POST /api/ai/word-suggest { terms: string[1..10] }`, per term:

1. Duplicates are checked first (client, `check-bulk`); the AI is not asked for words
   you already have unless you insist.
2. Dictionary lookup, cache first: [Free Dictionary API](https://dictionaryapi.dev)
   (Wiktionary data, no key). Cached in `DictionaryEntry` for 30 days (not found: 7).
   5 s timeout, at most 2 requests in flight, spaced out. Any failure falls back to
   AI-only, tagged "AI" instead of "Dictionary + AI".
3. Similar-word candidates are pre-filtered on the server (Levenshtein ≤ 2, shared
   prefix/stem of 4+ letters, or the same part of speech with a shared stem; at most
   20). The whole word list is never sent. The model may only pick from these; other
   picks are dropped. The UI asks "Similar to: X — add to the same group?" and sets the
   group only after you confirm.
4. One call for all terms: up to 8 dictionary senses as context, `effort: "low"`,
   thinking off, structured output, `max_tokens = 400 + 350 × terms`, one retry. It also returns the entry type, up to 3 collocations, a note when your language uses a different collocation, and an origin for idioms.
5. "Other meanings" lists the raw dictionary senses; picking one replaces the definition
   (no extra call) and clears the meaning only if the AI wrote it and you didn't edit it.

The daily suggest limit (Settings, default 100) counts **terms**. A batch larger than
what is left gets `429 SUGGEST_LIMIT` with `remainingToday`; bulk fill then retries with
that many terms. One suggestion costs roughly $0.00015 per word with Haiku 5.5.

`npm run backfill:dictionary [-- --dry]` fills only empty `phonetic` / `audioUrl` of
existing words (never definitions or meanings), through the same cache and rate limit.

The speaker button plays the dictionary recording and falls back to the browser's speech
synthesis. Example sentences always use speech synthesis. Definitions and audio from the
dictionary come from Wiktionary via the Free Dictionary API (credited in Settings and on
words whose definition came from it).

## Frequency band

Every word gets an approximate frequency band — **Top 3k** (rank ≤ 3,000), **3–5k**,
**5–9k** or **Rare** (> 9,000 or not in the list) — from a local list; no request and no AI.

- Data: `packages/shared/src/frequency/en-subtitles-20k.json`, the 20,000 most frequent word
  forms of [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave,
  built from OpenSubtitles 2018 (film and series subtitles). Licence:
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); the derived JSON is under
  the same licence (see `LICENSE.md` next to it). Credited in Settings.
- Lookup: `rank = min(rank(surface form), rank(lemma))`, lemmas from
  [compromise](https://github.com/spencermountain/compromise) (MIT) — "ropes" → "rope",
  "running" → "run". Collocations use their rarest content word; idioms have no band.
- The client loads the list as a separate chunk, only in the Add / Edit form.
- `queueOrder = FREQUENCY` (Settings) introduces the most common words first. Words queued
  for more than 30 days still come first (oldest first), and unranked words sort inside the
  Rare band (oldest first), never after it. The similar-word rule still applies.
- `npm run backfill:frequency [-- --dry]` fills `frequencyRank` for existing words.

## Meaning in your language

A word can have a short meaning in your language (`translation`, at most 60 characters,
e.g. `köpük` or `isteksiz, gönülsüz`). The English definition stays the primary meaning.
It is shown under the definition on the New word screen, and on Review, Cloze/Production
and Quiz cards **only after the answer is shown**, so recall never becomes a translation
lookup. It is not shown in the sentence task. Bulk paste takes it as an optional 4th
column: `word | definition | example | turkish`. Search also matches it.

## API additions for the UI (read-only)

| Endpoint / field                                   | What it gives                                                                                                                          |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/session/today` → `reviews[].previews`    | Due date per rating (`AGAIN`/`HARD`/`GOOD`/`EASY`), or `null` for a same-day retry                                                     |
| `GET /api/session/today` → `sentenceWords[]`       | All of today's sentence words; `doneToday` is true once the word has a `SENTENCE_TASK` log today; `previews` is `null` once done       |
| `POST /api/words/check-bulk` `{ terms: string[] }` | `{ duplicates: [{ term, matches: [{ id, term, status }] }] }`, case-insensitive. Bulk paste flags duplicates before anything is saved. |
| `GET /api/stats/retention`                         | `{ windowDays, reviews, passed, retention (null below 30), target }`                                                                   |
| `GET/POST /api/words/:id/encounters`               | "I met it again" (`WILD`) and the encounter list with its count                                                                        |
| `POST /api/words/:id/leech/snooze`                 | "Not now" on the leech banner                                                                                                          |
| `GET /api/words/source-titles`                     | `{ recent, all }` source titles for the form and the filter                                                                            |
| `POST /api/ai/mnemonic` `{ wordId }`               | Two memory-hint options                                                                                                                |
| `GET/POST /api/reading/today`                      | Today's cached passage / generate one; `POST /api/reading/:id/complete` logs the encounters                                            |
| `POST /api/session/new-word-suggestion`            | `{ action: 'APPLY', newWordsPerDay }` or `{ action: 'SNOOZE' }`                                                                        |

## Quiz notifications (Web Push)

```bash
npm run vapid       # prints VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, paste into .env
```

Then enable notifications in **Settings**. A cron job runs every minute. At each quiz
time outside quiet hours, it sends one notification for a word you are learning. Tapping
it opens `/quiz/:wordId`. The answer is logged only (see the rules above). Each time slot
is recorded in the database, so a restart can't send the same slot twice. Expired
subscriptions are removed automatically.

Limits:

- Push needs **HTTPS** (only `localhost` is exempt).
- On **iOS/iPadOS** (16.4+), push works only after **Add to Home Screen**; the Settings
  page tells you so.
- The notification is sent by the server, so the app does not need to be open. The
  device must be online.

## Deploying to one VPS

```bash
# on the server, with Node 24+ and Postgres
git clone … lexi && cd lexi
npm ci
cp .env.example .env    # NODE_ENV=production, SERVE_CLIENT=true, CLIENT_ORIGIN=https://lexi.example.com,
                        # DATABASE_URL, APP_PASSWORD, JWT_SECRET, ANTHROPIC_API_KEY, VAPID_*
npm run build
npm run db:deploy -w @lexi/server        # apply migrations (no dev prompts)
npm run db:seed                          # optional, first time only
NODE_ENV=production node apps/server/dist/index.js
```

Run the last line under systemd (or pm2) and put a TLS reverse proxy in front of it.
Caddy:

```
lexi.example.com {
  reverse_proxy 127.0.0.1:3000
}
```

The app trusts one proxy hop (`trust proxy = 1`) so the login rate limit sees real IPs.
`sw.js`, `index.html` and the manifest are served with `no-cache`. Hashed assets are
cached for a year. A new deploy is picked up by the service worker on the next load.

## Scripts

| Command                                       | What it does                                        |
| --------------------------------------------- | --------------------------------------------------- |
| `npm run dev`                                 | Shared (watch) + server (tsx watch) + client (Vite) |
| `npm run build`                               | Build all three                                     |
| `npm start`                                   | Start the built server                              |
| `npm test`                                    | Vitest, all workspaces                              |
| `npm run typecheck` / `lint` / `format`       | tsc, ESLint, Prettier                               |
| `npm run db:up`                               | Postgres via docker compose                         |
| `npm run db:migrate`                          | `prisma migrate dev`                                |
| `npm run db:seed -- [--demo] [--reset]`       | Seed                                                |
| `npm run db:studio -w @lexi/server`           | Prisma Studio                                       |
| `npm run vapid`                               | New VAPID key pair                                  |
| `npm run backfill:dictionary [-- --dry]`      | Fill missing IPA/audio of existing words            |
| `npm run backfill:frequency [-- --dry]`       | Fill the frequency rank of existing words           |
| `node apps/client/scripts/generate-icons.mjs` | Regenerate PWA icons (no dependencies)              |
| `npm run screenshots -w @lexi/client`         | Playwright: 390×844 shots of every screen           |

## Design

The UI follows `docs/design/DESIGN.md` (tokens, type, components) and the screen
mockups in `docs/design/screens/*.dc.html`. Tokens live in `apps/client/src/index.css`
(`@theme`), shared components in `apps/client/src/components/ui/`. Fonts (Inter,
Space Grotesk) are self-hosted through Fontsource.

For a visual check against the mockups:

```bash
npx playwright install chromium          # once
npm run screenshots -w @lexi/client      # → apps/client/screenshots/*.png (git-ignored)
```

The run starts Vite on port 5199, mocks every `/api` call with the typed fixtures in
`apps/client/e2e/fixtures.ts` (no server or database needed) and freezes the clock at
the mockups' date. Playwright is a dev dependency only and does not download browsers
on `npm ci`.

## Data model (short)

- **Word**: the word, its content, status (`QUEUED` → `LEARNING` → `LEARNED`) and the FSRS
  card fields (`due`, `stability`, `difficulty`, `state`, `reps`, `lapses`, …).
  `queuedAt` sets the queue order. `confusableGroup` (normalized) is used for
  interference avoidance. Optional `translation`, `phonetic`, `audioUrl`, and
  `definitionSource` (`DICTIONARY_AI` / `AI` / `MANUAL`). v1.2: `entryType`, `origin`,
  `collocations`, `l1Mismatch`, `collocationNote`, `frequencyRank`, `sourceType`,
  `sourceTitle`, `contextSentence`, `isLeech`, `leechSnoozedUntilLapses`, `mnemonic`,
  `mnemonicSetAtLapses`.
- **Encounter**: a word met outside reviews (`WILD` or `READING`), unique per
  (word, reading passage). **ReadingPassage**: the day's generated texts (cache).
- **ReviewLog**: every answer, with its source (`SESSION`, `SENTENCE_TASK`,
  `QUIZ_NOTIFICATION`, `INTRO_RECALL`), format, local `reviewDay` and `scheduled`, which says whether this
  rating updated FSRS. Graduation counts distinct days of scheduled `GOOD`/`EASY` logs.
- **SentenceAttempt / SentenceAttemptWord**: your text, the AI result, per-word
  verdicts and errors.
- **AiCall**: one row per AI API call (purpose `SENTENCE_FEEDBACK` / `WORD_SUGGEST` /
  `MNEMONIC` / `READING`,
  model, tokens, terms, success, local day). **DictionaryEntry**: dictionary cache.
- **DailySession**: one row per local day: current step, which words are in today's
  sentence task, which new words were picked, and the backlog cap.
- **PushSubscription, QuizPush, Settings** (one row).

"Today" is always the local date in the timezone from Settings, so a review at 00:30
belongs to the new day.

## Project layout

```
apps/server/src/domain     pure functions + tests (dates, scheduler, queue, graduation, …)
apps/server/src/services   database work; one transaction per review
apps/server/src/routes     Express routers (zod-validated in and out)
apps/server/src/ai         provider interface, prompts, Anthropic implementation
apps/server/src/jobs       quiz cron
apps/client/src/pages      Today + /session (steps), Add, Words, Edit, Quiz, Settings, Login
apps/client/src/components/ui   design-system components (buttons, cards, rating bar, …)
apps/client/e2e            Playwright screenshot run (mocked API)
apps/client/src/sw.ts      service worker: precache, SPA navigation, push
packages/shared/src        schemas, enums, answer check, bulk parser
```
