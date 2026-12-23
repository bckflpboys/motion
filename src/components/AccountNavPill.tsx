'use client';

import React from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { LogIn } from 'lucide-react';

export default function AccountNavPill() {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return (
      <div className="h-7 w-16 animate-pulse rounded-lg bg-[var(--bg-surface-muted)]" />
    );
  }

  if (!session?.user) {
    return (
      <Link
        href="/login"
        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)]"
      >
        <LogIn className="h-3 w-3" />
        <span>Sign in</span>
      </Link>
    );
  }

  const initials = (session.user.name || session.user.email || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <Link
      href="/account"
      title={`Account (${session.user.email || session.user.name})`}
      className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-0.5 pr-2.5 pl-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)]"
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--text-primary)] font-mono text-[9.5px] font-bold text-[var(--bg-surface)]">
        {initials}
      </span>
      <span className="hidden max-w-[92px] truncate sm:inline">
        {session.user.name || 'Account'}
      </span>
    </Link>
  );
}

