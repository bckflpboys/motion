import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import AccountDashboard from '@/components/account/AccountDashboard';

async function AccountGate() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login?callbackUrl=/account');
  }
  return <AccountDashboard />;
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] font-mono text-xs text-[var(--text-muted)]">
          Loading encrypted account…
        </div>
      }
    >
      <AccountGate />
    </Suspense>
  );
}
