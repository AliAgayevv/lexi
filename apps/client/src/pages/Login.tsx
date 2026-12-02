import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { errorMessage } from '../api/http';
import { useLogin } from '../api/queries';
import { Button, Notice, TextInput } from '../components/ui';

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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="mb-2 font-serif text-5xl">Lexi</h1>
      <p className="mb-10 text-stone-500">Six words a day, remembered for good.</p>
      <form onSubmit={submit} className="space-y-4">
        <TextInput
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          autoComplete="current-password"
          autoFocus
        />
        <Button type="submit" block disabled={!password || login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
        {login.isError && <Notice tone="error">{errorMessage(login.error)}</Notice>}
      </form>
    </main>
  );
}
