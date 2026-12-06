import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { QueueOrder, Settings as SettingsValues } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { useLogout, useSettings, useUpdateSettings } from '../api/queries';
import {
  Button,
  Checkbox,
  FeedbackBanner,
  Field,
  Loading,
  Panel,
  Select,
  SessionHeader,
  TextInput,
  languageName,
} from '../components/ui';
import { DictionaryAttribution } from '../components/DictionaryAttribution';
import { FrequencyAttribution } from '../components/FrequencyAttribution';
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push';

export function Settings() {
  const settings = useSettings();
  return (
    <>
      <SessionHeader title="Settings" />
      <main className="flex flex-1 flex-col gap-6 px-5 pt-5 pb-8">
        {settings.isPending ? (
          <Loading />
        ) : settings.isError ? (
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(settings.error)}
          </FeedbackBanner>
        ) : (
          <>
            <SettingsForm
              initial={settings.data.settings}
              aiConfigured={settings.data.aiConfigured}
            />
            <PushSection vapidPublicKey={settings.data.vapidPublicKey} />
            <div className="flex flex-col gap-2">
              {settings.data.dictionaryProvider && <DictionaryAttribution />}
              <FrequencyAttribution />
            </div>
            <AccountSection />
          </>
        )}
      </main>
    </>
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
    dailySuggestLimit: String(initial.dailySuggestLimit),
    nativeLanguage: initial.nativeLanguage,
    introRecallTarget: String(initial.introRecallTarget),
    leechThreshold: String(initial.leechThreshold),
    queueOrder: initial.queueOrder as string,
    dailyReadingLimit: String(initial.dailyReadingLimit),
  });
  const [suggestTranslation, setSuggestTranslation] = useState(initial.suggestTranslation);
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
      dailySuggestLimit: Number(values.dailySuggestLimit),
      nativeLanguage: values.nativeLanguage.trim().toLowerCase(),
      suggestTranslation,
      introRecallTarget: Number(values.introRecallTarget),
      leechThreshold: Number(values.leechThreshold),
      queueOrder: values.queueOrder as QueueOrder,
      dailyReadingLimit: Number(values.dailyReadingLimit),
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <Field label="New words per day">
        {(id) => (
          <TextInput
            id={id}
            type="number"
            inputMode="numeric"
            min={0}
            max={30}
            value={values.newWordsPerDay}
            onChange={set('newWordsPerDay')}
          />
        )}
      </Field>
      <Field
        label="Order of new words"
        hint="Most common first still introduces words waiting over 30 days first."
      >
        {(id) => (
          <Select id={id} value={values.queueOrder} onChange={set('queueOrder')}>
            <option value="FIFO">Oldest first (as added)</option>
            <option value="FREQUENCY">Most common first</option>
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Quick recall target" hint="Correct answers per new word (1–4).">
          {(id) => (
            <TextInput
              id={id}
              type="number"
              inputMode="numeric"
              min={1}
              max={4}
              value={values.introRecallTarget}
              onChange={set('introRecallTarget')}
            />
          )}
        </Field>
        <Field label="Memory-hint after" hint="Lapses before a word is “stubborn”.">
          {(id) => (
            <TextInput
              id={id}
              type="number"
              inputMode="numeric"
              min={2}
              max={20}
              value={values.leechThreshold}
              onChange={set('leechThreshold')}
            />
          )}
        </Field>
      </div>
      <Field label="Quiz notification times" hint="24-hour times, separated by commas.">
        {(id) => (
          <TextInput
            id={id}
            value={values.quizTimes}
            onChange={set('quizTimes')}
            placeholder="11:00, 15:00, 19:00"
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Quiet hours from">
          {(id) => (
            <TextInput
              id={id}
              type="time"
              value={values.quietHoursStart}
              onChange={set('quietHoursStart')}
            />
          )}
        </Field>
        <Field label="until">
          {(id) => (
            <TextInput
              id={id}
              type="time"
              value={values.quietHoursEnd}
              onChange={set('quietHoursEnd')}
            />
          )}
        </Field>
      </div>
      <Field label="Timezone" hint="IANA name, e.g. Asia/Baku or Europe/London.">
        {(id) => (
          <TextInput
            id={id}
            value={values.timezone}
            onChange={set('timezone')}
            autoCapitalize="none"
            spellCheck={false}
          />
        )}
      </Field>
      <Field
        label="Daily AI feedback limit"
        hint={
          aiConfigured
            ? 'API calls per day, retries included.'
            : 'AI feedback is off: no API key on the server. You will rate your sentences yourself.'
        }
      >
        {(id) => (
          <TextInput
            id={id}
            type="number"
            inputMode="numeric"
            min={0}
            max={1000}
            value={values.dailyAiCallLimit}
            onChange={set('dailyAiCallLimit')}
          />
        )}
      </Field>
      {aiConfigured && (
        <Field
          label="Daily word-suggestion limit"
          hint="Words per day that “Suggest” and “Fill missing” may look up."
        >
          {(id) => (
            <TextInput
              id={id}
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              value={values.dailySuggestLimit}
              onChange={set('dailySuggestLimit')}
            />
          )}
        </Field>
      )}
      {aiConfigured && (
        <Field label="Daily reading limit" hint="Mini-reading texts per day, “New text” included.">
          {(id) => (
            <TextInput
              id={id}
              type="number"
              inputMode="numeric"
              min={0}
              max={20}
              value={values.dailyReadingLimit}
              onChange={set('dailyReadingLimit')}
            />
          )}
        </Field>
      )}
      <Field
        label="Your language"
        hint={`Language code of the optional meaning field (${languageName(values.nativeLanguage.trim().toLowerCase() || 'tr')}).`}
      >
        {(id) => (
          <TextInput
            id={id}
            value={values.nativeLanguage}
            onChange={set('nativeLanguage')}
            autoCapitalize="none"
            spellCheck={false}
            maxLength={3}
            placeholder="tr"
          />
        )}
      </Field>
      {aiConfigured && (
        <Checkbox checked={suggestTranslation} onChange={setSuggestTranslation}>
          Suggest a {languageName(values.nativeLanguage.trim().toLowerCase() || 'tr')} meaning
        </Checkbox>
      )}
      <Button type="submit" size="md" disabled={update.isPending}>
        {update.isPending ? 'Saving…' : 'Save settings'}
      </Button>
      {update.isSuccess && <FeedbackBanner tone="good">Saved.</FeedbackBanner>}
      {update.isError && (
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(update.error)}
        </FeedbackBanner>
      )}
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
    <Panel className="flex flex-col gap-3">
      <h2 className="m-0 text-base font-semibold">Quiz notifications</h2>
      {state === null ? (
        <p className="m-0 text-sm text-muted">Checking…</p>
      ) : !vapidPublicKey ? (
        <FeedbackBanner tone="info">
          Push is not configured on the server (VAPID keys missing).
        </FeedbackBanner>
      ) : (
        <>
          <p className="m-0 text-sm leading-normal text-text-2">{PUSH_TEXT[state]}</p>
          {(state === 'on' || state === 'off') && (
            <Button
              variant={state === 'on' ? 'secondary' : 'primary'}
              size="md"
              disabled={busy}
              onClick={() => void toggle()}
            >
              {busy ? 'One moment…' : state === 'on' ? 'Turn off on this device' : 'Turn on'}
            </Button>
          )}
        </>
      )}
      {error && (
        <FeedbackBanner tone="wrong" alert>
          {error}
        </FeedbackBanner>
      )}
    </Panel>
  );
}

function AccountSection() {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <section className="flex flex-col border-t border-border pt-5">
      <Button
        variant="secondary"
        size="md"
        disabled={logout.isPending}
        onClick={() => logout.mutate(undefined, { onSuccess: () => void navigate('/login') })}
      >
        Sign out
      </Button>
    </section>
  );
}
