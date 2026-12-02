import { useEffect } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { onUnauthorized } from '../api/http';
import { keys, useMe } from '../api/queries';
import { Loading, TabBar } from './ui';

/** Mobile-first: one centered column, max 480px wide (DESIGN §1). */
const COLUMN = 'mx-auto flex min-h-dvh w-full max-w-[480px] flex-col';

/** Checks the session; any later 401 (expired cookie) sends the user to the login screen. */
export function AuthGate() {
  const me = useMe();
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const next = encodeURIComponent(location.pathname + location.search);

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
    <>
      <Outlet />
      {/* New pages open at the top; back/forward restores the previous position. */}
      <ScrollRestoration />
    </>
  );
}

/** Today, Add, Words: page content with the tab bar at the bottom. */
export function TabLayout() {
  return (
    <div className={COLUMN}>
      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
      <TabBar />
    </div>
  );
}

/** Session, Quiz, Settings, Edit: full screen without the tab bar. */
export function PlainLayout() {
  return (
    <div className={COLUMN}>
      <Outlet />
    </div>
  );
}
