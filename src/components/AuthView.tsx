import React, { useState } from 'react';
import { ArrowLeft } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api.ts';
import type { Role, SafeUser } from '../types.ts';
import { BrandMark, Button, ErrorBanner, Field, inputClass } from './ui.tsx';

interface AuthViewProps {
  hasAdmin: boolean;
  initialMode: 'login' | 'register';
  onBack: () => void;
  onSuccess: (user: SafeUser, effectiveRole: Role) => void;
}

export function AuthView({ hasAdmin, initialMode, onBack, onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'setup' | 'login' | 'register'>(
    !hasAdmin ? 'setup' : initialMode
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if ((mode === 'setup' || mode === 'register') && name.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < (mode === 'login' ? 1 : 8)) {
      setError(
        mode === 'login'
          ? 'Enter your password.'
          : 'Choose a password with at least 8 characters.'
      );
      return;
    }

    setLoading(true);
    try {
      const endpoint =
        mode === 'setup'
          ? '/auth/setup'
          : mode === 'register'
            ? '/auth/register'
            : '/auth/login';
      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password };
      const res = await apiRequest<{ user: SafeUser; effectiveRole: Role }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      onSuccess(res.user, res.effectiveRole);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to complete sign in.');
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'setup'
      ? 'Set up administrator account'
      : mode === 'register'
        ? 'Create employee account'
        : 'Sign in to PeopleSphere';

  const subtitle =
    mode === 'setup'
      ? 'Claim the first local administrator account to manage organization records, roles, and sample data.'
      : mode === 'register'
        ? 'Self registration creates an employee role profile with access to attendance, leave, and training.'
        : 'Use your PeopleSphere workspace credentials to continue.';

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--surface-canvas)] px-4 py-8">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 body-5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft size={18} weight="regular" />
          <span>Back to overview</span>
        </button>
        <div className="flex items-center gap-2">
          <BrandMark size={26} />
          <span className="title-3 font-semibold text-[var(--text-primary)]">PeopleSphere</span>
        </div>
      </div>

      <main id="main-content" className="mx-auto my-8 w-full max-w-[440px]">
        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-8">
          <h1 className="heading-5 text-[var(--text-primary)]">{title}</h1>
          <p className="body-6 mt-2 text-[var(--text-secondary)]">{subtitle}</p>

          {error && (
            <div className="mt-5">
              <ErrorBanner message={error} onDismiss={() => setError('')} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
            {(mode === 'setup' || mode === 'register') && (
              <Field label="Full name" htmlFor="auth-name">
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nadia Okafor"
                  className={inputClass}
                  required
                />
              </Field>
            )}

            <Field label="Work email" htmlFor="auth-email">
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@harborline.example"
                className={inputClass}
                required
              />
            </Field>

            <Field
              label="Password"
              htmlFor="auth-password"
              hint={mode === 'login' ? undefined : 'Minimum 8 characters. Stored with salted scrypt hashing.'}
            >
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={inputClass}
                required
              />
            </Field>

            <Button type="submit" size="md" className="mt-2 w-full" disabled={loading}>
              {loading
                ? 'Please wait...'
                : mode === 'setup'
                  ? 'Create administrator account'
                  : mode === 'register'
                    ? 'Create account'
                    : 'Sign in'}
            </Button>
          </form>

          {hasAdmin && (
            <div className="mt-6 border-t border-[var(--border-secondary)] pt-4 text-center">
              {mode === 'login' ? (
                <p className="caption-2 text-[var(--text-secondary)]">
                  New team member?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="body-5 text-[var(--text-brand)] underline underline-offset-4"
                  >
                    Create an account
                  </button>
                </p>
              ) : (
                <p className="caption-2 text-[var(--text-secondary)]">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="body-5 text-[var(--text-brand)] underline underline-offset-4"
                  >
                    Sign in
                  </button>
                </p>
              )}
            </div>
          )}
        </div>

        <p className="caption-5 mt-4 text-center text-[var(--text-tertiary)]">
          Local portfolio instance · JSON file storage is not intended for production sensitive employee data.
        </p>
      </main>

      <div className="h-4" />
    </div>
  );
}
// Blueprint PR #085: verified module slice
// Blueprint PR #086: verified module slice
// Blueprint PR #087: verified module slice
