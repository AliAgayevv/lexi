import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { errorMessage } from '../api/http';
import { useLogin } from '../api/queries';
import { Button, FeedbackBanner, TextInput } from '../components/ui';

export function Login() {
  const [password, setPassword] = useState('');
  const login = useLogin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate(password, {
      // Only follow same-app paths.
      onSuccess: () =>
        void navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/', {
          replace: true,
        }),
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-8 px-6">
      <header className="flex flex-col gap-2">
        <h1 className="m-0 font-display text-[44px] leading-none font-semibold tracking-[-0.02em]">
          Lexi
        </h1>
        <p className="m-0 text-base text-muted">Six words a day, remembered for good.</p>
      </header>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <TextInput
          type="password"
          size="lg"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          autoComplete="current-password"
          autoFocus
        />
        <Button type="submit" disabled={!password || login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
        {login.isError && (
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(login.error)}
          </FeedbackBanner>
        )}
      </form>
    </main>
  );
}
