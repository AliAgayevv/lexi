import { X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { COLLOCATION_MAX, COLLOCATIONS_MAX } from '@lexi/shared';
import { TextButton } from './Button';
import { TextInput } from './Field';

const CHIP = 'rounded-full bg-chip px-2.5 py-1 text-[13px] font-medium text-text-2';

/** Read-only collocation chips ("make a decision", "tough decision"). */
export function CollocationList({ items }: { items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Collocations">
      {items.map((c) => (
        <li key={c} className={CHIP}>
          {c}
        </li>
      ))}
    </ul>
  );
}

/** Editable chips, at most 3: type and press Enter (or "Add"); × removes one. */
export function CollocationInput({
  value,
  onChange,
  labelId,
}: {
  value: readonly string[];
  onChange: (next: string[]) => void;
  labelId?: string;
}) {
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const full = value.length >= COLLOCATIONS_MAX;
  const add = () => {
    const v = draft.trim().replace(/\s+/g, ' ');
    if (v === '' || full) return;
    if (!value.some((c) => c.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setDraft('');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-labelledby={labelId}>
          {value.map((c) => (
            <li key={c} className={`${CHIP} flex items-center gap-1 py-0.5 pr-1`}>
              {c}
              <button
                type="button"
                aria-label={`Remove ${c}`}
                onClick={() => onChange(value.filter((x) => x !== c))}
                className="flex size-7 items-center justify-center rounded-full text-muted hover:bg-border"
              >
                <X size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="flex items-center gap-2">
          <TextInput
            id={inputId}
            aria-labelledby={labelId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={COLLOCATION_MAX}
            autoCapitalize="none"
            placeholder={value.length === 0 ? 'e.g. make a decision' : 'Another collocation'}
            size="sm"
          />
          <TextButton
            onClick={add}
            disabled={draft.trim() === ''}
            className="self-center disabled:text-placeholder"
          >
            Add
          </TextButton>
        </div>
      )}
    </div>
  );
}
