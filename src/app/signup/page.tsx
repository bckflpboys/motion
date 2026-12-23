'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import {
  Compass,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  ShieldCheck,
  Check,
} from 'lucide-react';

export default function SignupPage() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;
    return score;
  }, [password]);

  const strengthLabel =
    strength === 0 ? '' : strength <= 1 ? 'Weak' : strength === 2 ? 'Fair' : strength === 3 ? 'Good' : 'Strong';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not create account.');
        setLoading(false);
        return;
      }

      // Auto sign-in immediately after signup
      const loginRes = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (loginRes?.error) {
        router.push('/login');
        return;
      }

      router.push('/account');
      router.refresh();
    } catch {
      setError('Network error while creating account.');
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[var(--bg-page)] lg:grid-cols-12">
      {/* Left Editorial Brand Column */}
      <div className="hidden flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 lg:col-span-5 lg:flex">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
            <Compass className="h-4 w-4" />
          </div>
          <span className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
            Trace<span className="text-[var(--accent)]">Motion</span>
          </span>
        </Link>

        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0D7A5F]" />
            ZERO-PLAINTEXT DATA STORAGE
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Create your encrypted creator account.
          </h1>
          <ul className="space-y-2.5 pt-2 text-xs text-[var(--text-secondary)]">
            {[
              'Profile details & emails encrypted with AES-256-GCM at rest',
              'Cloud-save explainer boards directly to MongoDB',
              'Sync preferred export ratios, 120fps presets & theme',
              'Full security audit log & instant account deletion',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D7A5F]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
          <Link href="/" className="hover:text-[var(--text-primary)]">
            Studio
          </Link>
          <Link href="/board" className="hover:text-[var(--text-primary)]">
            Board
          </Link>
          <span className="ml-auto font-mono text-[10px]">Auth.js + MongoDB</span>
        </div>
      </div>

      {/* Right Signup Form */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-7">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
                <Compass className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                Trace<span className="text-[var(--accent)]">Motion</span>
              </span>
            </Link>
            <Link href="/login" className="text-xs font-semibold text-[var(--text-secondary)]">
              Sign in
            </Link>
          </div>

          <div className="studio-card rounded-2xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Create account
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Start saving encrypted boards and workspace settings.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@studio.com"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Password
                  </label>
                  {strengthLabel && (
                    <span className="font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                      {strengthLabel}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password.length > 0 && (
                  <div className="grid grid-cols-4 gap-1 pt-0.5">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1 rounded-full transition ${
                          strength >= lvl
                            ? lvl <= 1
                              ? 'bg-rose-500'
                              : lvl === 2
                                ? 'bg-amber-500'
                                : 'bg-[#0D7A5F]'
                            : 'bg-[var(--bg-surface-muted)]'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Confirm password
                </label>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {loading ? 'Encrypting & creating…' : 'Create Account'}
                {!loading && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-xs">
              <span className="text-[var(--text-secondary)]">Already have an account?</span>
              <Link
                href="/login"
                className="font-bold text-[var(--text-primary)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
            <Lock className="h-3 w-3" />
            All personal fields encrypted with AES-256-GCM before MongoDB write
          </div>
        </div>
      </div>
    </div>
  );
}

