import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from './cx';

const CONTROL =
  'w-full rounded-xl border-[1.5px] border-border-input bg-surface text-ink transition-colors focus:border-accent focus:ring-[3px] focus:ring-accent/15 focus:outline-none read-only:bg-bg';

const INPUT_SIZES = {
  /** 46px form field. */
  md: 'h-[46px] px-3.5 text-base',
  /** 46px, 15px text, for half-width fields. */
  sm: 'h-[46px] px-3 text-[15px]',
  /** 52px answer field with 17px text. */
  lg: 'h-13 px-4 text-[17px]',
} as const;

export function TextInput({
  size = 'md',
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'className'> & {
  size?: keyof typeof INPUT_SIZES;
}) {
  return <input className={cx(CONTROL, INPUT_SIZES[size])} {...rest} />;
}

export function TextArea({
  mono,
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> & { mono?: boolean }) {
  return (
    <textarea
      className={cx(
        CONTROL,
        'resize-none px-3.5 py-3',
        mono ? 'font-mono text-sm leading-normal' : 'text-base leading-[1.45]',
      )}
      {...rest}
    />
  );
}

export function Select(props: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'>) {
  return <select className={cx(CONTROL, 'h-[46px] px-2.5 text-[15px]')} {...props} />;
}

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-text-2">
      {children}
    </label>
  );
}

/** Label + control + optional helper text. The child receives the generated `id`. */
export function Field({
  label,
  hint,
  children,
  gap = 'gap-1.5',
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: (id: string) => ReactNode;
  gap?: string;
}) {
  const id = useId();
  return (
    <div className={cx('flex flex-col', gap)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children(id)}
      {hint && <p className="m-0 text-[13px] leading-[1.45] text-muted">{hint}</p>}
    </div>
  );
}

/** Native checkbox with a 44px-high hit area. */
export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-[18px] accent-accent"
      />
      {children}
    </label>
  );
}
