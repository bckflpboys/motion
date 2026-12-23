'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import {
  Compass,
  User,
  FolderKanban,
  SlidersHorizontal,
  ShieldCheck,
  CreditCard,
  LogOut,
  Sun,
  Moon,
  Sparkles,
  Clapperboard,
  Check,
  Lock,
  Trash2,
  ExternalLink,
  Download,
  Eye,
  EyeOff,
  AlertTriangle,
  KeyRound,
  Activity,
} from 'lucide-react';
import { BoardAspectRatio } from '@/types/board';
import { DEFAULT_USER_PREFERENCES, UserPreferences } from '@/types/account';

type AccountTab = 'profile' | 'projects' | 'preferences' | 'security' | 'plan';

interface AccountProfile {
  id: string;
  name: string;
  email: string;
  bio: string;
  company: string;
  location: string;
  website: string;
  plan: 'creator' | 'pro';
  encryptionVersion: string;
  createdAt: string;
  lastLoginAt?: string;
}

interface SecurityEventItem {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
}

interface CloudProjectSummary {
  id: string;
  name: string;
  aspectRatio: BoardAspectRatio;
  itemCount: number;
  duration: number;
  createdAt: string;
  updatedAt: string;
}

export default function AccountDashboard() {
  const { update: updateSession } = useSession();

  const [tab, setTab] = useState<AccountTab>('profile');
  const [isDark, setIsDark] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [events, setEvents] = useState<SecurityEventItem[]>([]);
  const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
  const [showFullEmail, setShowFullEmail] = useState(false);

  // Editable Profile form
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');

  // Security password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);

  // Danger Zone delete confirmation
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  }, []);

  const loadAccount = useCallback(async () => {
    try {
      const [profRes, projRes] = await Promise.all([
        fetch('/api/account/profile'),
        fetch('/api/account/projects'),
      ]);
      if (profRes.ok) {
        const data = (await profRes.json()) as {
          profile: AccountProfile;
          preferences: UserPreferences;
          events: SecurityEventItem[];
        };
        setProfile(data.profile);
        setName(data.profile.name || '');
        setBio(data.profile.bio || '');
        setCompany(data.profile.company || '');
        setLocation(data.profile.location || '');
        setWebsite(data.profile.website || '');
        setPreferences({ ...DEFAULT_USER_PREFERENCES, ...data.preferences });
        setEvents(data.events || []);
        const prefDark = data.preferences?.theme === 'dark';
        setIsDark(prefDark);
        document.documentElement.classList.toggle('dark', prefDark);
      }
      if (projRes.ok) {
        const pData = (await projRes.json()) as { projects: CloudProjectSummary[] };
        setProjects(pData.projects || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handleToggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    setPreferences((p) => ({ ...p, theme: next ? 'dark' : 'light' }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, bio, company, location, website }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        flashToast(data.error || 'Could not save profile');
        return;
      }
      await updateSession({ name: name.trim() });
      await loadAccount();
      flashToast('Encrypted profile saved');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
      });
      if (!res.ok) {
        flashToast('Failed to save preferences');
        return;
      }
      document.documentElement.classList.toggle('dark', preferences.theme === 'dark');
      setIsDark(preferences.theme === 'dark');
      await loadAccount();
      flashToast('Preferences saved & encrypted');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPwError(data.error || 'Could not change password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      await loadAccount();
      flashToast('Password updated (bcrypt-12)');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadProject = async (id: string, projName: string) => {
    const res = await fetch(`/api/account/projects/${id}`);
    if (!res.ok) {
      flashToast('Could not decrypt project');
      return;
    }
    const { project } = await res.json();
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projName.replace(/\s+/g, '-').toLowerCase()}.tracemotion.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashToast('Decrypted & downloaded project');
  };

  const handleDeleteProject = async (id: string) => {
    const res = await fetch(`/api/account/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      flashToast('Deleted cloud project');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setDeleteError(data.error || 'Could not delete account.');
        setDeletingAccount(false);
        return;
      }
      await signOut({ callbackUrl: '/' });
    } catch {
      setDeleteError('Request failed.');
      setDeletingAccount(false);
    }
  };

  const maskedEmail = profile?.email
    ? profile.email.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => `${a}${'•'.repeat(Math.max(3, b.length))}${c}`)
    : '';

  const initials = (profile?.name || profile?.email || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const TABS: { id: AccountTab; label: string; icon: typeof User; count?: number }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'projects', label: 'Cloud Boards', icon: FolderKanban, count: projects.length },
    { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
    { id: 'security', label: 'Security', icon: ShieldCheck },
    { id: 'plan', label: 'Plan & Limits', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      {/* Slim Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-1.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)] text-white">
                <Compass className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-extrabold tracking-tight text-[var(--text-primary)]">
                Trace<span className="text-[var(--accent)]">Motion</span>
              </span>
            </Link>

            <div className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Sparkles className="h-3 w-3" /> Studio
              </Link>
              <Link
                href="/board"
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Clapperboard className="h-3 w-3" /> Board
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleToggleTheme}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
              title="Toggle Light / Dark Mode"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-3 w-3" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Account Header Banner */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--text-primary)] font-mono text-base font-bold text-[var(--bg-surface)]">
              {initials}
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                {profile?.name || 'Loading account…'}
              </h1>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                <span>{showFullEmail ? profile?.email : maskedEmail}</span>
                {profile?.email && (
                  <button
                    onClick={() => setShowFullEmail((v) => !v)}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    title={showFullEmail ? 'Hide email' : 'Reveal decrypted email'}
                  >
                    {showFullEmail ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0D7A5F]/30 bg-[#0D7A5F]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#0D7A5F]">
            <Lock className="h-3 w-3" />
            AES-256-GCM ENCRYPTED
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Left Tab Navigation */}
          <aside className="md:col-span-3">
            <nav className="studio-card space-y-1 rounded-2xl p-2">
              {TABS.map(({ id, label, icon: Icon, count }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </span>
                    {typeof count === 'number' && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                          active
                            ? 'bg-white/15 text-[var(--bg-surface)]'
                            : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Tab Content */}
          <section className="md:col-span-9">
            {loading ? (
              <div className="studio-card rounded-2xl p-10 text-center font-mono text-xs text-[var(--text-muted)]">
                Decrypting account data…
              </div>
            ) : (
              <>
                {/* ==================== TAB 1: PROFILE ==================== */}
                {tab === 'profile' && (
                  <form onSubmit={handleSaveProfile} className="studio-card space-y-5 rounded-2xl p-6">
                    <div className="border-b border-[var(--border-subtle)] pb-4">
                      <h2 className="text-sm font-bold text-[var(--text-primary)]">Profile Details</h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Every field below is encrypted with AES-256-GCM before saving to MongoDB.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Display Name">
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                        />
                      </Field>

                      <Field label="Email (Encrypted Index)">
                        <input
                          value={profile?.email || ''}
                          disabled
                          className="w-full cursor-not-allowed rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 font-mono text-xs text-[var(--text-muted)]"
                        />
                      </Field>

                      <Field label="Studio / Company">
                        <input
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          placeholder="Independent Creator"
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                        />
                      </Field>

                      <Field label="Location">
                        <input
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="City, Country"
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                        />
                      </Field>

                      <div className="sm:col-span-2">
                        <Field label="Website / Channel">
                          <input
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            placeholder="https://youtube.com/@yourchannel"
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                          />
                        </Field>
                      </div>

                      <div className="sm:col-span-2">
                        <Field label="Bio">
                          <textarea
                            rows={3}
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder="Short description of what you animate…"
                            className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                          />
                        </Field>
                      </div>
                    </div>

                    <div className="flex items-center justify-end border-t border-[var(--border-subtle)] pt-4">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {saving ? 'Encrypting…' : 'Save Profile'}
                      </button>
                    </div>
                  </form>
                )}

                {/* ==================== TAB 2: CLOUD BOARDS ==================== */}
                {tab === 'projects' && (
                  <div className="studio-card space-y-5 rounded-2xl p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
                      <div>
                        <h2 className="text-sm font-bold text-[var(--text-primary)]">
                          Encrypted Cloud Boards
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          Save any board from File ▾ → Save to Cloud. All project payloads are encrypted at rest.
                        </p>
                      </div>
                      <Link
                        href="/board"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
                      >
                        <Clapperboard className="h-3.5 w-3.5" />
                        Open Board
                      </Link>
                    </div>

                    {projects.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] py-12 text-center">
                        <FolderKanban className="mx-auto mb-2 h-6 w-6 text-[var(--text-muted)]" />
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          No cloud boards saved yet
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                          Open the Board editor and choose File → Save to Cloud.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {projects.map((p) => (
                          <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                                {p.name}
                              </div>
                              <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                                {p.aspectRatio} · {p.itemCount} layers · {p.duration}s · Updated{' '}
                                {new Date(p.updatedAt).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/board?cloudId=${p.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[var(--text-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--bg-surface)] hover:opacity-90"
                              >
                                <ExternalLink className="h-3 w-3" /> Open
                              </Link>
                              <button
                                onClick={() => handleDownloadProject(p.id, p.name)}
                                title="Decrypt & download .json"
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteProject(p.id)}
                                title="Delete cloud board"
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-rose-500 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ==================== TAB 3: PREFERENCES ==================== */}
                {tab === 'preferences' && (
                  <div className="studio-card space-y-5 rounded-2xl p-6">
                    <div className="border-b border-[var(--border-subtle)] pb-4">
                      <h2 className="text-sm font-bold text-[var(--text-primary)]">
                        Workspace Preferences
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Default studio theme, export settings, and intelligent reflow behavior.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            Studio Theme
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Warm Stone Paper (Light) or Carbon Slate (Dark)
                          </div>
                        </div>
                        <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
                          {(['light', 'dark'] as const).map((mode) => (
                            <button
                              key={mode}
                              onClick={() => setPreferences((p) => ({ ...p, theme: mode }))}
                              className={`rounded-md px-3 py-1 capitalize transition ${
                                preferences.theme === mode
                                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                        <div>
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            Default Board Ratio
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Preferred starting canvas format
                          </div>
                        </div>
                        <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 font-mono text-[11px] font-semibold">
                          {(['16:9', '9:16', '1:1', '4:5'] as BoardAspectRatio[]).map((r) => (
                            <button
                              key={r}
                              onClick={() =>
                                setPreferences((p) => ({ ...p, defaultAspectRatio: r }))
                              }
                              className={`rounded-md px-2.5 py-1 transition ${
                                preferences.defaultAspectRatio === r
                                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                        <div>
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            Default Export Frame Rate
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Up to 120fps ultra-smooth video output
                          </div>
                        </div>
                        <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 font-mono text-[11px] font-semibold">
                          {([24, 30, 60, 120] as const).map((fps) => (
                            <button
                              key={fps}
                              onClick={() =>
                                setPreferences((p) => ({ ...p, defaultExportFps: fps }))
                              }
                              className={`rounded-md px-2.5 py-1 transition ${
                                preferences.defaultExportFps === fps
                                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {fps}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                        <div>
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            Intelligent Ratio Fit by Default
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Auto-reflow items, arrows, and camera shots across ratios
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setPreferences((p) => ({
                              ...p,
                              intelligentFitDefault: !p.intelligentFitDefault,
                            }))
                          }
                          className={`rounded-lg border px-3 py-1 text-[11px] font-bold transition ${
                            preferences.intelligentFitDefault
                              ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                          }`}
                        >
                          {preferences.intelligentFitDefault ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-[var(--border-subtle)] pt-4">
                      <button
                        onClick={handleSavePreferences}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {saving ? 'Saving…' : 'Save Preferences'}
                      </button>
                    </div>
                  </div>
                )}

                {/* ==================== TAB 4: SECURITY & ENCRYPTION ==================== */}
                {tab === 'security' && (
                  <div className="space-y-5">
                    {/* Encryption Verification Overview */}
                    <div className="studio-card rounded-2xl p-6">
                      <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-sm font-bold text-[var(--text-primary)]">
                          Data Encryption &amp; Auth Status
                        </h2>
                        <span className="font-mono text-[10px] font-bold text-[#0D7A5F]">
                          {profile?.encryptionVersion || 'aes-256-gcm-v1'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {[
                          {
                            title: 'AES-256-GCM Field Encryption',
                            sub: 'Profile, emails, preferences & saved boards encrypted with unique IV + auth tag.',
                          },
                          {
                            title: 'HMAC-SHA256 Blind Indexing',
                            sub: 'Lookup keys are keyed hashes — plaintext email is never indexed.',
                          },
                          {
                            title: 'Bcrypt Cost-12 Passwords',
                            sub: 'Per-user cryptographic salt & adaptive hashing.',
                          },
                          {
                            title: 'Auth.js Encrypted JWT Session',
                            sub: 'HttpOnly signed & encrypted session cookies.',
                          },
                        ].map((item) => (
                          <div
                            key={item.title}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                              <ShieldCheck className="h-3.5 w-3.5 text-[#0D7A5F]" />
                              {item.title}
                            </div>
                            <p className="mt-1 text-[11px] text-[var(--text-muted)]">{item.sub}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Change Password */}
                    <form onSubmit={handleChangePassword} className="studio-card space-y-4 rounded-2xl p-6">
                      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                        <KeyRound className="h-4 w-4 text-[var(--accent)]" />
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">
                          Change Password
                        </h3>
                      </div>

                      {pwError && (
                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          {pwError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Field label="Current Password">
                          <input
                            type="password"
                            required
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                          />
                        </Field>
                        <Field label="New Password">
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                          />
                        </Field>
                        <Field label="Confirm New">
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                          />
                        </Field>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={saving}
                          className="rounded-xl bg-[var(--text-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-60"
                        >
                          Update Password
                        </button>
                      </div>
                    </form>

                    {/* Recent Security Activity */}
                    <div className="studio-card space-y-3 rounded-2xl p-6">
                      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                        <Activity className="h-4 w-4 text-[var(--text-secondary)]" />
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">
                          Recent Account Activity
                        </h3>
                      </div>
                      <div className="space-y-1.5">
                        {events.length === 0 ? (
                          <div className="text-xs text-[var(--text-muted)]">No activity yet.</div>
                        ) : (
                          events.map((ev) => (
                            <div
                              key={ev.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                            >
                              <span className="font-medium text-[var(--text-primary)]">
                                {ev.summary}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                                {new Date(ev.createdAt).toLocaleString()}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Danger Zone */}
                    <form
                      onSubmit={handleDeleteAccount}
                      className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 space-y-3"
                    >
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="h-4 w-4" />
                        <h3 className="text-sm font-bold">Danger Zone — Delete Account</h3>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Permanently removes your encrypted user profile, security logs, and all cloud-saved boards from MongoDB.
                      </p>
                      {deleteError && (
                        <div className="text-xs font-semibold text-rose-600">{deleteError}</div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="password"
                          required
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="Confirm password to delete"
                          className="min-w-[220px] flex-1 rounded-xl border border-rose-500/30 bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
                        />
                        <button
                          type="submit"
                          disabled={deletingAccount}
                          className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          {deletingAccount ? 'Deleting…' : 'Delete Account'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* ==================== TAB 5: PLAN & LIMITS ==================== */}
                {tab === 'plan' && (
                  <div className="studio-card space-y-5 rounded-2xl p-6">
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                          Active Workspace
                        </span>
                        <h2 className="mt-0.5 text-lg font-extrabold text-[var(--text-primary)]">
                          Creator Studio
                        </h2>
                      </div>
                      <span className="rounded-full bg-[#0D7A5F]/15 px-3 py-1 font-mono text-[11px] font-bold text-[#0D7A5F]">
                        ACTIVE
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">
                          CLOUD BOARDS
                        </div>
                        <div className="mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                          {projects.length}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">
                          MAX EXPORT
                        </div>
                        <div className="mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                          4K · 120fps
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">
                          ENCRYPTION
                        </div>
                        <div className="mt-1 text-2xl font-extrabold text-[#0D7A5F]">AES-256</div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      {[
                        'Unlimited local Studio & Board exports (MP4, WebM, PNG, SVG, React .tsx)',
                        'Multi-ratio simultaneous batch export with Intelligent Fit',
                        'PDF, DOCX, and Video Seek/Jump choreography layers',
                        'Encrypted MongoDB cloud board storage & preferences sync',
                      ].map((perk) => (
                        <div
                          key={perk}
                          className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"
                        >
                          <Check className="h-3.5 w-3.5 text-[#0D7A5F]" />
                          <span>{perk}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl bg-[var(--text-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">{label}</span>
      {children}
    </label>
  );
}

