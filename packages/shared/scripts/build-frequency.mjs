/**
 * Builds src/frequency/en-subtitles-20k.json (word form → rank) from FrequencyWords'
 * OpenSubtitles 2018 English list. The raw list is not kept in the repo:
 *
 *   curl -sO https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt
 *   node packages/shared/scripts/build-frequency.mjs en_50k.txt
 *
 * Source: Hermit Dave, FrequencyWords (https://github.com/hermitdave/FrequencyWords),
 * built from OpenSubtitles 2018 (http://opus.nlpl.eu/OpenSubtitles2018.php).
 * Content licence: CC BY-SA 4.0 — the generated JSON is under the same licence.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TOP = 20_000;
const input = process.argv[2];
if (!input) {
  console.error('Usage: node build-frequency.mjs <path to en_50k.txt>');
  process.exit(1);
}

// Plain words only: drops tokenizer fragments like "'s", "'t" and numbers.
const WORD = /^[a-z]+(?:['-][a-z]+)*$/;
const ranks = {};
let rank = 0;
for (const line of readFileSync(input, 'utf8').split('\n')) {
  const [form] = line.trim().split(/\s+/);
  if (!form || !WORD.test(form) || form in ranks) continue;
  ranks[form] = ++rank;
  if (rank >= TOP) break;
}
const out = fileURLToPath(new URL('../src/frequency/en-subtitles-20k.json', import.meta.url));
// Wrapped in an object: bundlers turn top-level JSON keys into named exports, and words
// like "eval" or "arguments" are not valid export names.
const data = {
  source:
    'FrequencyWords by Hermit Dave (OpenSubtitles 2018), https://github.com/hermitdave/FrequencyWords',
  license: 'CC BY-SA 4.0',
  ranks,
};
writeFileSync(out, JSON.stringify(data) + '\n');
process.stdout.write(`Wrote ${rank} forms to ${out}\n`);
