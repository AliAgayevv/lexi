# en-subtitles-20k.json

The 20,000 most frequent English word forms (form → rank, 1 = most frequent), derived from
**FrequencyWords** by Hermit Dave — <https://github.com/hermitdave/FrequencyWords> — which is
built from the OpenSubtitles 2018 corpus (<http://opus.nlpl.eu/OpenSubtitles2018.php>).

- Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This derived file
  is shared under the same licence.
- Changes: kept `en_50k.txt` entries made of letters (with inner `'` or `-`), dropped
  tokenizer fragments such as `'s` and `'t` and numbers, re-ranked, cut at 20,000.
- Regenerate with `node packages/shared/scripts/build-frequency.mjs en_50k.txt`.
