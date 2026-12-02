import { useCallback, useSyncExternalStore } from 'react';

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Voice preference: en-US, then en-GB, then any English; natural/enhanced voices first. */
function pickVoice(): SpeechSynthesisVoice | null {
  if (!supported) return null;
  const voices = window.speechSynthesis.getVoices();
  const score = (v: SpeechSynthesisVoice) => {
    const lang = v.lang.replace('_', '-').toLowerCase();
    let s = lang === 'en-us' ? 30 : lang === 'en-gb' ? 20 : lang.startsWith('en') ? 10 : -100;
    if (/natural|enhanced|premium|neural/i.test(v.name)) s += 5;
    if (v.localService) s += 1;
    return s;
  };
  const best = [...voices].sort((a, b) => score(b) - score(a))[0];
  return best && score(best) > 0 ? best : null;
}

let voice: SpeechSynthesisVoice | null = null;
const listeners = new Set<() => void>();

if (supported) {
  voice = pickVoice();
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    voice = pickVoice();
    listeners.forEach((l) => l());
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Browser text-to-speech. `supported` is false where the Web Speech API is missing. */
export function useSpeech() {
  const currentVoice = useSyncExternalStore(
    subscribe,
    () => voice,
    () => null,
  );

  const speak = useCallback(
    (text: string) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentVoice?.lang ?? 'en-US';
      if (currentVoice) utterance.voice = currentVoice;
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    },
    [currentVoice],
  );

  return { supported, speak };
}
