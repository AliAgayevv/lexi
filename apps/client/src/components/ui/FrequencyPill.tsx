import { FREQUENCY_BAND_LABELS, FREQUENCY_HINT, type FrequencyBand } from '@lexi/shared';

/** Neutral chip with the frequency band ("Top 3k" … "Rare"); the tooltip says it is approximate. */
export function FrequencyPill({ band }: { band: FrequencyBand }) {
  const label = FREQUENCY_BAND_LABELS[band];
  return (
    <span
      title={FREQUENCY_HINT}
      aria-label={`Frequency: ${label}. ${FREQUENCY_HINT}`}
      className="rounded-full bg-chip px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-text-2"
    >
      {label}
    </span>
  );
}
