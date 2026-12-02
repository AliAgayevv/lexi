import { useEffect, useRef } from 'react';

export type HotkeyMap = Partial<Record<string, () => void>>;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * Desktop shortcuts. Keys are `KeyboardEvent.key` values (' ' for Space, '1'…'4', 'Enter').
 * Ignored while typing in a field, so Enter there keeps its normal form-submit behaviour.
 */
export function useHotkeys(map: HotkeyMap, enabled = true): void {
  const ref = useRef(map);
  useEffect(() => {
    ref.current = map;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (isTypingTarget(e.target)) return;
      const handler = ref.current[e.key];
      if (!handler) return;
      // Space/Enter on a focused button would otherwise "click" it as well.
      e.preventDefault();
      handler();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
