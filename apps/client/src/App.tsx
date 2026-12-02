import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ApiRequestError } from './api/http';
import { Layout } from './components/Layout';
import { AddWords } from './pages/AddWords';
import { EditWord } from './pages/EditWord';
import { Login } from './pages/Login';
import { Quiz } from './pages/Quiz';
import { Settings } from './pages/Settings';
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
    element: <Layout />,
    children: [
      { index: true, element: <TodayPage /> },
      { path: 'add', element: <AddWords /> },
      { path: 'words', element: <WordList /> },
      { path: 'words/:id/edit', element: <EditWord /> },
      { path: 'quiz/:wordId', element: <Quiz /> },
      { path: 'settings', element: <Settings /> },
      { path: '*', element: <p className="py-16 text-center text-stone-500">Page not found.</p> },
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
