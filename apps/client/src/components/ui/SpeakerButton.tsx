import { Volume1, Volume2 } from 'lucide-react';
import { useSpeech } from '../../hooks/useSpeech';
import { cx } from './cx';

type Variant = 'outline' | 'filled' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  outline: 'size-11 border border-border bg-surface text-accent hover:bg-bg',
  filled: 'size-12 bg-accent text-white hover:bg-accent-hover',
  ghost: 'size-11 text-accent hover:bg-accent-soft',
};

/**
 * Plays a word's recorded pronunciation (`audioUrl`, from the dictionary) and falls back
 * silently to the browser's speech synthesis when there is none or it fails to load.
 * Example sentences pass no `audioUrl` and always use speech synthesis.
 */
export function SpeakerButton({
  text,
  audioUrl,
  label = 'Play pronunciation',
  variant = 'outline',
  iconSize = 20,
}: {
  text: string;
  audioUrl?: string | null;
  label?: string;
  variant?: Variant;
  iconSize?: number;
}) {
  const { supported, speak } = useSpeech();
  if (!supported && !audioUrl) return null;
  const Icon = variant === 'ghost' ? Volume1 : Volume2;

  const play = () => {
    if (!audioUrl) return speak(text);
    let fellBack = false;
    const fallback = () => {
      if (fellBack) return;
      fellBack = true;
      speak(text);
    };
    const audio = new Audio(audioUrl);
    audio.addEventListener('error', fallback, { once: true });
    audio.play().catch(fallback);
    return undefined;
  };

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={play}
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full transition-colors',
        VARIANTS[variant],
      )}
    >
      <Icon size={iconSize} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
