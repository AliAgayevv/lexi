import { useEffect } from 'react';
import {
  Navigate,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { onUnauthorized } from '../api/http';
import { keys, useMe } from '../api/queries';
import { Loading, cx } from './ui';

const NAV = [
  { to: '/', label: 'Today', end: true },
  { to: '/add', label: 'Add', end: false },
  { to: '/words', label: 'Words', end: false },
  { to: '/settings', label: 'Settings', end: false },
];

/** Signed-in shell: checks the session, then shows the page with a minimal nav. */
export function Layout() {
  const me = useMe();
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const next = encodeURIComponent(location.pathname + location.search);

  // Any 401 later on (expired cookie) sends the user to the login screen.
  useEffect(
    () =>
      onUnauthorized(() => {
        qc.removeQueries({ queryKey: keys.me });
        void navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`, {
          replace: true,
        });
      }),
    [navigate, qc],
  );

  if (me.isPending) return <Loading />;
  if (me.isError) return <Navigate to={`/login?next=${next}`} replace />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pb-28 sm:pb-10">
      <header className="flex items-center justify-between py-5">
        <NavLink to="/" className="font-serif text-2xl">
          Lexi
        </NavLink>
        <nav className="hidden gap-1 sm:flex" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  'rounded-lg px-3 py-2 text-base',
                  isActive
                    ? 'font-medium text-stone-900 dark:text-stone-100'
                    : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-100',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      {/* New pages open at the top; back/forward restores the previous position. */}
      <ScrollRestoration />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-stone-200 bg-stone-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden dark:border-stone-800 dark:bg-stone-950/95"
      >
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cx(
                'py-4 text-center text-sm',
                isActive ? 'font-semibold text-stone-900 dark:text-stone-100' : 'text-stone-500',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
