import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { Settings as SettingsValues } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { useLogout, useSettings, useUpdateSettings } from '../api/queries';
import { Button, Field, Loading, Notice, PageTitle, TextInput } from '../components/ui';
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push';

export function Settings() {
  const settings = useSettings();
  if (settings.isPending) return <Loading />;
  if (settings.isError) return <Notice tone="error">{errorMessage(settings.error)}</Notice>;
  return (
    <div className="space-y-10">
      <PageTitle>Settings</PageTitle>
      <SettingsForm initial={settings.data.settings} aiConfigured={settings.data.aiConfigured} />
      <PushSection vapidPublicKey={settings.data.vapidPublicKey} />
      <AccountSection />
    </div>
  );
}

function SettingsForm({
  initial,
  aiConfigured,
}: {
  initial: SettingsValues;
  aiConfigured: boolean;
}) {
  const update = useUpdateSettings();
  const [values, setValues] = useState({
    newWordsPerDay: String(initial.newWordsPerDay),
    quizTimes: initial.quizTimes.join(', '),
    timezone: initial.timezone,
    dailyAiCallLimit: String(initial.dailyAiCallLimit),
    quietHoursStart: initial.quietHoursStart ?? '',
    quietHoursEnd: initial.quietHoursEnd ?? '',
  });
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    update.mutate({
      newWordsPerDay: Number(values.newWordsPerDay),
      quizTimes: values.quizTimes
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      timezone: values.timezone.trim(),
      dailyAiCallLimit: Number(values.dailyAiCallLimit),
      quietHoursStart: values.quietHoursStart || null,
      quietHoursEnd: values.quietHoursEnd || null,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="New words per day">
        <TextInput
          type="number"
          inputMode="numeric"
          min={0}
          max={30}
          value={values.newWordsPerDay}
          onChange={set('newWordsPerDay')}
        />
      </Field>
      <Field label="Quiz notification times" hint="24-hour times, separated by commas.">
        <TextInput
          value={values.quizTimes}
          onChange={set('quizTimes')}
          placeholder="11:00, 15:00, 19:00"
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Quiet hours from">
          <TextInput type="time" value={values.quietHoursStart} onChange={set('quietHoursStart')} />
        </Field>
        <Field label="until">
          <TextInput type="time" value={values.quietHoursEnd} onChange={set('quietHoursEnd')} />
        </Field>
      </div>
      <Field label="Timezone" hint="IANA name, e.g. Asia/Baku or Europe/London.">
        <TextInput
          value={values.timezone}
          onChange={set('timezone')}
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <Field
        label="Daily AI feedback limit"
        hint={
          aiConfigured
            ? 'API calls per day, retries included.'
            : 'AI feedback is off: no API key on the server. You will rate your sentences yourself.'
        }
      >
        <TextInput
          type="number"
          inputMode="numeric"
          min={0}
          max={1000}
          value={values.dailyAiCallLimit}
          onChange={set('dailyAiCallLimit')}
        />
      </Field>
      <Button type="submit" block disabled={update.isPending}>
        {update.isPending ? 'Saving…' : 'Save settings'}
      </Button>
      {update.isSuccess && <Notice tone="success">Saved.</Notice>}
      {update.isError && <Notice tone="error">{errorMessage(update.error)}</Notice>}
    </form>
  );
}

const PUSH_TEXT: Record<PushState, string> = {
  unsupported: 'This browser does not support push notifications.',
  'needs-install':
    'On iPhone and iPad, notifications work only after you add Lexi to your Home Screen (Share → Add to Home Screen) and open it from there.',
  denied:
    'Notifications are blocked for this site. Allow them in your browser settings, then come back.',
  off: 'Get a one-question quiz at your quiz times — the digital card on your desk.',
  on: 'Quiz notifications are on for this device.',
};

function PushSection({ vapidPublicKey }: { vapidPublicKey: string | null }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getPushState().then(setState);
  }, []);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      if (state === 'on') await disablePush();
      else if (vapidPublicKey) await enablePush(vapidPublicKey);
      setState(await getPushState());
    } catch (err) {
      setError(errorMessage(err));
      setState(await getPushState());
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Quiz notifications</h2>
      {state === null ? (
        <p className="text-stone-500">Checking…</p>
      ) : !vapidPublicKey ? (
        <Notice>Push is not configured on the server (VAPID keys missing).</Notice>
      ) : (
        <>
          <p className="text-base text-stone-600 dark:text-stone-400">{PUSH_TEXT[state]}</p>
          {(state === 'on' || state === 'off') && (
            <Button
              variant={state === 'on' ? 'secondary' : 'primary'}
              block
              disabled={busy}
              onClick={() => void toggle()}
            >
              {busy ? 'One moment…' : state === 'on' ? 'Turn off on this device' : 'Turn on'}
            </Button>
          )}
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </section>
  );
}

function AccountSection() {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <section className="space-y-3 border-t border-stone-200 pt-6 dark:border-stone-800">
      <Button
        variant="ghost"
        onClick={() => logout.mutate(undefined, { onSuccess: () => void navigate('/login') })}
      >
        Sign out
      </Button>
    </section>
  );
}
