import { useNativeLanguage } from '../../hooks/useNativeLanguage';

/**
 * Native-language meaning under the English definition: a small language chip and the
 * meaning in 16px text-2, so it always reads as secondary to the definition.
 */
export function TranslationRow({ text }: { text: string }) {
  const lang = useNativeLanguage();
  return (
    <p className="m-0 flex items-baseline gap-2 text-base leading-normal text-text-2">
      <span
        className="shrink-0 rounded-md bg-chip px-1.5 py-0.5 text-[11px] leading-none font-semibold tracking-[0.04em] text-text-2"
        title={languageName(lang)}
      >
        {lang.toUpperCase()}
      </span>
      <span lang={lang}>{text}</span>
    </p>
  );
}

/** "tr" → "Turkish" (English display name of a language code). */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}
