/** A saved memory hint: muted note with a small "Memory hint" label. */
export function MnemonicNote({ text }: { text: string }) {
  return (
    <p className="m-0 flex flex-col gap-1 text-sm leading-normal text-text-2">
      <span className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
        Memory hint
      </span>
      {text}
    </p>
  );
}
