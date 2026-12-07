'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api-client';
import { Alert } from './ui';

export function ProfileForm({
  user,
  timeZones,
}: {
  user: { name: string; householdSize: number; weekStartsOn: 0 | 1; timeZone: string };
  timeZones: string[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setBusy(true);
    setStatus(null);
    try {
      await api('/auth/me', {
        method: 'PATCH',
        body: {
          name: String(d.get('name')),
          householdSize: Number(d.get('householdSize')),
          weekStartsOn: Number(d.get('weekStartsOn')),
          timeZone: String(d.get('timeZone')),
        },
      });
      setStatus({ tone: 'success', text: 'Settings saved.' });
      router.refresh();
    } catch (err) {
      setStatus({ tone: 'danger', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-3" aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="text-xl font-semibold">
        Household
      </h2>
      {status ? <Alert tone={status.tone}>{status.text}</Alert> : null}
      <div>
        <label htmlFor="name" className="label">
          Your name
        </label>
        <input
          id="name"
          name="name"
          className="input"
          defaultValue={user.name}
          required
          maxLength={60}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="householdSize" className="label">
            People you cook for
          </label>
          <input
            id="householdSize"
            name="householdSize"
            type="number"
            min={1}
            max={20}
            className="input"
            defaultValue={user.householdSize}
          />
        </div>
        <div>
          <label htmlFor="weekStartsOn" className="label">
            Week starts on
          </label>
          <select
            id="weekStartsOn"
            name="weekStartsOn"
            className="input"
            defaultValue={String(user.weekStartsOn)}
          >
            <option value="1">Monday</option>
            <option value="0">Sunday</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="timeZone" className="label">
          Time zone
        </label>
        <select id="timeZone" name="timeZone" className="input" defaultValue={user.timeZone}>
          {timeZones.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
        <p className="text-muted mt-1 text-xs">Decides what “today” means on your plan.</p>
      </div>
      <button className="btn-primary" disabled={busy}>
        {busy ? 'Saving…' : 'Save settings'}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [status, setStatus] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    setBusy(true);
    setStatus(null);
    try {
      await api('/auth/password', {
        method: 'POST',
        body: {
          currentPassword: String(d.get('currentPassword')),
          newPassword: String(d.get('newPassword')),
        },
      });
      form.reset();
      setStatus({ tone: 'success', text: 'Password changed. Other devices have been signed out.' });
    } catch (err) {
      setStatus({ tone: 'danger', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-3" aria-labelledby="password-heading">
      <h2 id="password-heading" className="text-xl font-semibold">
        Password
      </h2>
      {status ? <Alert tone={status.tone}>{status.text}</Alert> : null}
      <div>
        <label htmlFor="currentPassword" className="label">
          Current password
        </label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          className="input"
          required
        />
      </div>
      <div>
        <label htmlFor="newPassword" className="label">
          New password
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          className="input"
          required
        />
      </div>
      <button className="btn-secondary" disabled={busy}>
        Change password
      </button>
    </form>
  );
}
