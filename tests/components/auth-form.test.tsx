import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AuthForm } from '@/components/auth-form';
import { mockFetch } from '../support/fetch-mock';
import { router } from '../support/components-setup';

describe('AuthForm', () => {
  it('validates in the browser before calling the API', async () => {
    const api = mockFetch();
    render(<AuthForm mode="register" />);
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(api.fn).not.toHaveBeenCalled();
  });

  it('signs in and goes to the requested page', async () => {
    const api = mockFetch({ body: { user: {} } });
    render(<AuthForm mode="login" next="/plan?week=2026-12-14" />);
    await userEvent.type(screen.getByLabelText('Email'), 'Demo@Forkcast.app');
    await userEvent.type(screen.getByLabelText('Password'), 'forkcast-demo');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/plan?week=2026-12-14'));
    expect(api.call(0)).toEqual({
      url: '/api/v1/auth/login',
      method: 'POST',
      body: { email: 'demo@forkcast.app', password: 'forkcast-demo' },
    });
  });

  it('ignores off-site redirect targets', async () => {
    mockFetch({ body: { user: {} } });
    render(<AuthForm mode="login" next="//evil.example" />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'whatever1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/today'));
  });

  it('shows the server message on failure', async () => {
    mockFetch({
      status: 401,
      body: { error: { code: 'UNAUTHENTICATED', message: 'Email or password is incorrect.' } },
    });
    render(<AuthForm mode="login" />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});
