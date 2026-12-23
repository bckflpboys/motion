'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import {
  Compass,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Clapperboard,
} from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });
      if (res?.error) {
        setError('Invalid email or password.');
        setLoading(false);
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError('Sign-in failed. Please try again.');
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

        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0D7A5F]" />
            AES-256-GCM ENCRYPTED WORKSPACE
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Your boards, camera rigs, and exports — synced &amp; encrypted.
          </h1>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <Sparkles className="mb-2 h-4 w-4 text-[var(--accent)]" />
              <div className="text-xs font-bold text-[var(--text-primary)]">Logo Studio</div>
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Trace SVGs &amp; images into self-drawing motion.
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <Clapperboard className="mb-2 h-4 w-4 text-[var(--accent)]" />
              <div className="text-xs font-bold text-[var(--text-primary)]">Explainer Board</div>
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Keyframed camera, docs, videos &amp; 120fps export.
              </div>
            </div>
          </div>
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

      {/* Right Login Card */}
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
            <Link href="/board" className="text-xs font-semibold text-[var(--text-secondary)]">
              Back to Board
            </Link>
          </div>

          <div className="studio-card rounded-2xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Sign in
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Access your encrypted TraceMotion account and cloud boards.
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
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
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
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {loading ? 'Signing in…' : 'Sign in'}
                {!loading && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-xs">
              <span className="text-[var(--text-secondary)]">New here?</span>
              <Link
                href="/signup"
                className="font-bold text-[var(--text-primary)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
              >
                Create an account
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
            <Lock className="h-3 w-3" />
            Protected with AES-256-GCM field encryption &amp; bcrypt-12
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}>
      <LoginForm />
    </Suspense>
  );
}

