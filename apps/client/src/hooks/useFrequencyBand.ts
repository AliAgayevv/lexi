import { useEffect, useState } from 'react';
import type { EntryType, FrequencyBand } from '@lexi/shared';
import type * as Frequency from '@lexi/shared/frequency';

type FrequencyModule = typeof Frequency;
let loading: Promise<FrequencyModule> | null = null;
/** The frequency list and lemmatizer are a separate chunk, loaded on first use. */
const loadFrequency = () => (loading ??= import('@lexi/shared/frequency'));

/**
 * The frequency band of a term, looked up locally (no request) as it is typed. Undefined
 * while the list loads or for an empty term; null when there is no band (idioms).
 */
export function useFrequencyBand(
  term: string,
  entryType: EntryType = 'WORD',
): FrequencyBand | null | undefined {
  const [mod, setMod] = useState<FrequencyModule | null>(null);
  const trimmed = term.trim();
  useEffect(() => {
    if (trimmed === '' || mod) return undefined;
    let alive = true;
    loadFrequency()
      .then((m) => alive && setMod(m))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [trimmed, mod]);
  if (!mod || trimmed === '') return undefined;
  return mod.frequencyBandOf(trimmed, entryType);
}
