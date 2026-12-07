'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { ApiError, api } from '@/lib/api-client';
import { loginSchema, registerSchema } from '@/lib/schemas';
import { Alert, FieldError } from './ui';

type Mode = 'login' | 'register';

function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/today';
}

export function AuthForm({ mode, next }: { mode: Mode; next?: string | null }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const input =
      mode === 'register'
        ? { ...form, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }
        : form;
    const parsed = (mode === 'register' ? registerSchema : loginSchema).safeParse(input);
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api(`/auth/${mode}`, { method: 'POST', body: parsed.data });
      router.replace(safeNext(next ?? null));
      router.refresh();
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setMessage(err.message);
      } else {
        setMessage('Could not reach the server. Try again.');
      }
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <h1 className="text-2xl font-semibold">
        {mode === 'login' ? 'Welcome back' : 'Create your account'}
      </h1>
      {message ? <Alert>{message}</Alert> : null}
      {mode === 'register' ? (
        <div>
          <label htmlFor="name" className="label">
            Name
          </label>
          <input id="name" name="name" className="input" autoComplete="given-name" />
          <FieldError messages={errors.name} />
        </div>
      ) : null}
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" />
        <FieldError messages={errors.email} />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        />
        <FieldError messages={errors.password} />
      </div>
      <button type="submit" className="btn-primary w-full" disabled={busy}>
        {busy ? 'Just a moment…' : mode === 'login' ? 'Sign in' : 'Create account'}
      </button>
      <p className="text-muted text-center text-sm">
        {mode === 'login' ? (
          <>
            New here?{' '}
            <Link href="/register" className="text-accent font-semibold">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link href="/login" className="text-accent font-semibold">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
