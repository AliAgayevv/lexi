import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'dark' | 'secondary';
export type ButtonSize = 'lg' | 'md' | 'sm';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-[14px] px-5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-hover',
  dark: 'bg-ink text-white hover:bg-ink/85',
  secondary: 'border border-border-input bg-surface text-ink hover:bg-bg',
};

/** 56px on its own, 52px when paired with a secondary button (DESIGN §4); 46px inline with a field. */
const SIZES: Record<ButtonSize, string> = {
  lg: 'h-14',
  md: 'h-13',
  sm: 'h-[46px] px-4 text-[15px]',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'lg'): string {
  return cx(BASE, VARIANTS[variant], SIZES[size]);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = 'primary',
  size = 'lg',
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return <button type={type} className={cx(buttonClass(variant, size), className)} {...rest} />;
}

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function ButtonLink({
  variant = 'primary',
  size = 'lg',
  className,
  ...rest
}: ButtonLinkProps) {
  return <Link className={cx(buttonClass(variant, size), className)} {...rest} />;
}

/** Small bordered button used inside lists and banners (40px, radius 10). */
export function SmallButton({
  tone = 'neutral',
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'neutral' | 'danger' }) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-10 items-center justify-center rounded-[10px] border px-3 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        tone === 'danger'
          ? 'border-again-border bg-surface text-again hover:bg-again-bg'
          : 'border-border-input bg-surface text-ink hover:bg-bg',
        className,
      )}
      {...rest}
    />
  );
}

/** Text-style action in accent color, e.g. "+ Add another example". */
export function TextButton({
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-9 items-center self-start px-1 text-sm font-semibold text-accent hover:text-accent-hover',
        className,
      )}
      {...rest}
    />
  );
}
