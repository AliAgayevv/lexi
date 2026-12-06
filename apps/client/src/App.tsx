import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ApiRequestError } from './api/http';
import { AuthGate, PlainLayout, TabLayout } from './components/Layout';
import { AddWords } from './pages/AddWords';
import { EditWord } from './pages/EditWord';
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { Quiz } from './pages/Quiz';
import { ReadingView } from './pages/ReadingView';
import { Settings } from './pages/Settings';
import { PracticePage } from './pages/today/PracticePage';
import { SessionPage } from './pages/today/SessionPage';
import { TodayPage } from './pages/today/TodayPage';
import { WordList } from './pages/WordList';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      // Don't retry client errors (401, 404, validation); retry network blips once.
      retry: (count, error) =>
        !(error instanceof ApiRequestError && error.status >= 400 && error.status < 500) &&
        count < 1,
    },
  },
});

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <AuthGate />,
    children: [
      {
        element: <TabLayout />,
        children: [
          { index: true, element: <TodayPage /> },
          { path: 'add', element: <AddWords /> },
          { path: 'words', element: <WordList /> },
          { path: '*', element: <NotFound /> },
        ],
      },
      {
        element: <PlainLayout />,
        children: [
          { path: 'session', element: <SessionPage /> },
          { path: 'practice', element: <PracticePage /> },
          { path: 'quiz/:wordId', element: <Quiz /> },
          { path: 'reading', element: <ReadingView /> },
          { path: 'settings', element: <Settings /> },
          { path: 'words/:id/edit', element: <EditWord /> },
        ],
      },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
