import { CalendarDays, List, Plus, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { cx } from './cx';

const TABS: { to: string; label: string; icon: LucideIcon; end: boolean }[] = [
  { to: '/', label: 'Today', icon: CalendarDays, end: true },
  { to: '/add', label: 'Add', icon: Plus, end: false },
  { to: '/words', label: 'Words', icon: List, end: false },
];

/** Bottom navigation on tab screens: Today, Add, Words. */
export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 flex border-t border-border bg-surface px-2 pt-2 pb-[calc(24px+env(safe-area-inset-bottom))]"
    >
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cx(
              'flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-xs',
              isActive ? 'font-semibold text-accent' : 'font-medium text-muted hover:text-ink',
            )
          }
        >
          <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
