import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from './cx';

const BASE = 'flex size-11 shrink-0 items-center justify-center rounded-xl text-ink';
const BORDERED = 'border border-border bg-surface hover:bg-bg';
const PLAIN = 'hover:bg-ink/5';

/** 44×44 icon-only button; `label` becomes its accessible name. */
export function IconButton({
  label,
  bordered,
  className,
  type = 'button',
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  label: string;
  bordered?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(BASE, bordered ? BORDERED : PLAIN, className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconLink({
  to,
  label,
  bordered,
  children,
}: {
  to: string;
  label: string;
  bordered?: boolean;
  children: ReactNode;
}) {
  return (
    <Link to={to} aria-label={label} className={cx(BASE, bordered ? BORDERED : PLAIN)}>
      {children}
    </Link>
  );
}
