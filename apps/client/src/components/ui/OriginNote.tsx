/** The literal origin of an idiom: a muted note with a small "Origin" label. */
export function OriginNote({ origin }: { origin: string }) {
  return (
    <p className="m-0 flex flex-col gap-1 text-sm leading-normal text-muted">
      <span className="text-xs font-semibold tracking-[0.06em] uppercase">Origin</span>
      {origin}
    </p>
  );
}
