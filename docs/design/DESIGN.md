# Lexi — Design Guide

This file is the source of truth for Lexi's UI. The files in `screens/` are the approved
mockups, one per screen. Match them closely: layout, spacing, colors, type, copy.

> The `.dc.html` files are mockups written in a small templating format.
> `<sc-if>`, `<sc-for>`, `{{ ... }}`, `<x-dc>`, `<helmet>` and `support.js` are mockup-only —
> do not copy them into the app. Read the **inline `style="..."` values** as the exact spec
> and translate them to Tailwind classes / theme tokens.

## 1. Principles

- **Mobile-first.** Design baseline is a 390 × 844 phone. On larger screens the app stays a
  single centered column, `max-width: 480px`, with the same layout.
- **One primary action per screen**, placed at the bottom within thumb reach.
- **Minimal:** flat surfaces, 1px borders, no gradients, no decorative shadows
  (the only shadow is the active segment in a segmented control), no emoji.
- **Color never carries meaning alone.** Rating buttons and status pills always have a text label.
- **Accessible:** text contrast ≥ 4.5:1, touch targets ≥ 44 × 44 px, real `<button>`, `<a>`,
  `<label>` + `<input>`; icon-only buttons get `aria-label`.

## 2. Color tokens

| Token | Hex | Use |
|---|---|---|
| `bg` | `#F7F8FA` | App background |
| `surface` | `#FFFFFF` | Cards, inputs, tab bar |
| `ink` | `#101828` | Primary text, dark buttons |
| `text-2` | `#344054` | Secondary text, labels |
| `muted` | `#475467` | Helper text, meta, inactive tabs |
| `placeholder` | `#667085` | Input placeholders |
| `border` | `#E4E7EC` | Card borders, dividers, progress track |
| `border-input` | `#D0D5DD` | Input and secondary-button borders |
| `segmented` | `#EAECF0` | Segmented control background |
| `chip` | `#F2F4F7` | Neutral chips, inactive step numbers |
| `accent` | `#3538CD` | Primary buttons, active tab, progress, links |
| `accent-hover` | `#2D31A6` | Hover/pressed accent |
| `accent-soft` | `#EEF0FF` | "New word" badge, "Learning" pill |
| `again` | `#B42318` / bg `#FEF3F2` / border `#FDA29B` | Again rating, wrong answer |
| `hard` | `#B54708` / bg `#FFFAEB` | Hard rating, minor issues |
| `good` | `#067647` / bg `#ECFDF3` | Good rating, correct, "Learned" pill |
| `easy` | `#175CD3` | Easy rating |

Tailwind v4 (`src/index.css`):

```css
@theme {
  --color-bg: #F7F8FA;
  --color-surface: #FFFFFF;
  --color-ink: #101828;
  --color-text-2: #344054;
  --color-muted: #475467;
  --color-placeholder: #667085;
  --color-border: #E4E7EC;
  --color-border-input: #D0D5DD;
  --color-segmented: #EAECF0;
  --color-chip: #F2F4F7;
  --color-accent: #3538CD;
  --color-accent-hover: #2D31A6;
  --color-accent-soft: #EEF0FF;
  --color-again: #B42318;
  --color-again-bg: #FEF3F2;
  --color-again-border: #FDA29B;
  --color-hard: #B54708;
  --color-hard-bg: #FFFAEB;
  --color-good: #067647;
  --color-good-bg: #ECFDF3;
  --color-easy: #175CD3;
  --font-sans: "Inter", system-ui, sans-serif;
  --font-display: "Space Grotesk", "Inter", sans-serif;
}
```

## 3. Typography

Fonts: **Inter** 400/500/600 for UI text, **Space Grotesk** 500/600 for page titles and
vocabulary words (the word on a card is always Space Grotesk).

| Role | Font | Size / weight | Notes |
|---|---|---|---|
| Page title ("Today", "Add words") | Space Grotesk | 30–34 / 600 | letter-spacing −0.02em |
| Word on a card | Space Grotesk | 34–40 / 600 | letter-spacing −0.02em |
| Cloze sentence | Space Grotesk | 24 / 500 | line-height 1.4 |
| Definition | Inter | 18–19 / 400 | line-height 1.45 |
| Body / buttons | Inter | 15–16 / 400–600 | |
| Secondary / meta | Inter | 13–14 / 400–500 | color `muted` |
| Card label (caps) | Inter | 12 / 600 | letter-spacing 0.06em, color `muted`, e.g. "RECALL THE MEANING" |
| Tab label | Inter | 12 / 500 (active 600) | |

## 4. Spacing, radius, sizes

- Screen padding: **20px** left/right; 24px top on tab screens, 16px under session headers.
- Vertical gaps between blocks: 12–20px. Card padding: 16px (list cards) to 24px (study cards).
- Radius: study card **20**, list card **16**, buttons **14**, inputs **12**, small buttons 10–12, pills/chips 999.
- Heights: primary button **56** (52 when paired with a secondary), inputs **46–52**,
  rating buttons **64** (52 in Quiz), segmented control 40 inside a 4px padded track.
- Progress bar: 4px high (6px on Today), radius 2–3, track `border`, fill `accent`.

## 5. Components

- **TabBar** — 3 tabs: Today, Add, Words. White, top border, `padding: 8px 8px 24px`
  (+ `env(safe-area-inset-bottom)`). Active: `accent`, weight 600. Shown only on tab screens.
- **SessionHeader** — close button (44 × 44, X icon) left, centered title (15/600) + subtitle
  (13, muted, e.g. "3 of 14"), empty 44px right; progress bar underneath.
- **StudyCard** — white, 1px border, radius 20, padding 24, vertical gap 16: caps label →
  word + SpeakerButton → part of speech (14, italic, muted) → divider → definition → example box
  (`bg` background, radius 12, padding 12×14, the word in bold `ink`).
- **SpeakerButton** — 44 × 44 circle, 1px border, accent icon. Primary variant (New word): filled accent.
- **RatingBar** — 4-column grid, gap 8: Again / Hard / Good / Easy; white buttons with 1px border,
  colored label (15/600) and the next interval below (12, muted).
- **Buttons** — Primary: `accent` bg, white. Dark: `ink` bg, white (used for "Show answer" and "Check").
  Secondary: white, 1px `border-input`, `ink` text.
- **SegmentedControl** — `segmented` track, padding 4, radius 12; active segment white, 600,
  shadow `0 1px 2px rgba(16,24,40,.08)`; inactive transparent, `muted`.
- **FeedbackBanner** — radius 12, padding 14×16, 15px: good (`good-bg`/`good` + check icon),
  hard (`hard-bg`/`hard`), wrong (`again-bg`/`again` + "I was right" small button).
- **StatusPill** — 12/600, padding 2×8: Learning (`accent-soft`/`accent`), Learned (`good-bg`/`good`),
  Queued (`chip`/`text-2`).
- **Stepper item (Today)** — white card radius 16, padding 16: number circle 32px, title 16/600,
  subtitle 13 muted, right-aligned count. Current step: 1.5px `accent` border and filled number.
- **AI feedback card** — white card radius 16: header row "AI feedback" + verdict pill,
  corrected sentence with the fix highlighted (`good-bg`/`good`, bold), explanation (14, muted),
  divider, "Rated Hard · next review in 3 days" (13, muted).

## 6. Icons

Use `lucide-react`, stroke width **1.8**, size 18–22: `CalendarDays` (Today), `Plus` (Add),
`List` (Words), `Volume2` (speaker), `X` (close), `Check`, `Search`, `Bell`, `SlidersHorizontal` (settings).

## 7. Screen map

| Mockup | Route | Notes |
|---|---|---|
| `Main.dc.html` | `/` | Today: date, title, progress line, 3-step stepper, "Start …" button, next quiz time, tab bar |
| `Review.dc.html` | `/session` (recognition card) | "Show answer" (dark) → definition + example + RatingBar |
| `Cloze.dc.html` | `/session` (production / cloze card) | Sentence with blank, hint, input, "Check" → FeedbackBanner → "Continue" |
| `Sentence.dc.html` | `/session` (sentence step) | Segmented "One per word / One paragraph", word chips, word card, textarea, AI feedback card, "Rewrite" + "Next word" |
| `NewWord.dc.html` | `/session` (new words step) | "NEW WORD" badge, word, filled speaker, definition, examples with speakers, note, dots, "Back" + "Next word" |
| `AddWord.dc.html` | `/add` | Segmented "Single / Bulk paste", form fields, "Add to queue", tab bar |
| `Words.dc.html` | `/words` | Search, status filter chips, word list with pills + due, AI usage card, tab bar |
| `Quiz.dc.html` | `/quiz/:wordId` | Opened from a push notification; single recall card, RatingBar without intervals, "only logged" note |
