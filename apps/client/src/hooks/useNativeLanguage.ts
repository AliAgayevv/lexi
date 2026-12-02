import { useSettings } from '../api/queries';

/** The language code of the optional translation field (Settings), "tr" until loaded. */
export function useNativeLanguage(): string {
  return useSettings().data?.settings.nativeLanguage ?? 'tr';
}
