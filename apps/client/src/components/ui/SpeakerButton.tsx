import { Volume1, Volume2 } from 'lucide-react';
import { useSpeech } from '../../hooks/useSpeech';
import { cx } from './cx';

type Variant = 'outline' | 'filled' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  outline: 'size-11 border border-border bg-surface text-accent hover:bg-bg',
  filled: 'size-12 bg-accent text-white hover:bg-accent-hover',
  ghost: 'size-11 text-accent hover:bg-accent-soft',
};

/** Reads `text` aloud with the browser's speech synthesis; hidden where unsupported. */
export function SpeakerButton({
  text,
  label = 'Play pronunciation',
  variant = 'outline',
  iconSize = 20,
}: {
  text: string;
  label?: string;
  variant?: Variant;
  iconSize?: number;
}) {
  const { supported, speak } = useSpeech();
  if (!supported) return null;
  const Icon = variant === 'ghost' ? Volume1 : Volume2;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => speak(text)}
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full transition-colors',
        VARIANTS[variant],
      )}
    >
      <Icon size={iconSize} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
