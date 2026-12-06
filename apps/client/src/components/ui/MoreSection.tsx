import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { cx } from './cx';

/** Collapsible extra details, closed by default: 14px text-2 trigger with a chevron. */
export function MoreSection({
  children,
  label = 'More',
  defaultOpen = false,
}: {
  children: ReactNode;
  label?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-text-2 hover:text-ink"
      >
        {label}
        <ChevronDown
          size={18}
          strokeWidth={1.8}
          aria-hidden="true"
          className={cx('transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div id={id} className="flex flex-col gap-3">
          {children}
        </div>
      )}
    </div>
  );
}
