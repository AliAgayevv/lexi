/** The bundled frequency list is CC BY-SA 4.0: credit it in Settings. */
export function FrequencyAttribution() {
  return (
    <p className="m-0 text-[13px] leading-[1.45] text-muted">
      Word frequency bands:{' '}
      <a href="https://github.com/hermitdave/FrequencyWords" target="_blank" rel="noreferrer">
        FrequencyWords
      </a>{' '}
      by Hermit Dave, from OpenSubtitles 2018 (
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
        CC BY-SA 4.0
      </a>
      ). Approximate: based on word-form frequency.
    </p>
  );
}
