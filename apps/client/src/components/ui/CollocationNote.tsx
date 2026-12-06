/** "Different from my language" note, in hard colors. */
export function CollocationNote({ note }: { note: string }) {
  return (
    <p className="m-0 rounded-xl bg-hard-bg px-3.5 py-2.5 text-sm leading-normal text-hard">
      {note}
    </p>
  );
}
