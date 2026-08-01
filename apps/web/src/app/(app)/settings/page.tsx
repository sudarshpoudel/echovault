'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Bell, Download, Trash2, Lock, Globe, Sun, Moon, LogOut, UserCheck, HeartHandshake, AlertCircle, CheckCircle2, Plane } from 'lucide-react';
import { clearDevSession, useDevSession, useDevVaultId, getDevVaultId, apiGet, apiPatch } from '@/lib/devSession';

interface MemoryListResponse {
  success: boolean;
  data: { items: { id: string; encryptedTitle: string; memorizedAt: string; status: string }[]; total: number };
}

type Theme = 'dark' | 'light';

function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  return (localStorage.getItem('echovault-theme') as Theme) ?? 'dark';
}

function applyTheme(theme: Theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  localStorage.setItem('echovault-theme', theme);
}

export default function SettingsPage() {
  const router = useRouter();
  const session = useDevSession();
  const vaultId = useDevVaultId();
  // Lazy initialiser rather than an effect: the stored theme is known at first
  // render on the client, so copying it in afterwards only causes a flash.
  const [theme, setTheme] = useState<Theme>(getStoredTheme);

  // T19: Memory Guardian
  const [guardianEmail, setGuardianEmail] = useState('');
  const [guardianSaved, setGuardianSaved] = useState(false);

  // T20: Bereavement Mode — server state, not a local toggle.
  const [bereavementMode, setBereavementMode] = useState(false);
  const [bereavementConfirm, setBereavementConfirm] = useState(false);
  const [bereavementBusy, setBereavementBusy] = useState(false);
  const [bereavementError, setBereavementError] = useState('');

  async function setBereavement(enabled: boolean) {
    const vid = getDevVaultId();
    if (!vid) return;
    setBereavementBusy(true);
    setBereavementError('');
    try {
      const res = await apiPatch<{ success: boolean; data: { isInBereavementMode: boolean } }>(
        `/api/v1/vaults/${vid}/bereavement`,
        { enabled }
      );
      setBereavementMode(res.data.isInBereavementMode);
    } catch (err) {
      setBereavementError(err instanceof Error ? err.message : 'Could not update bereavement mode.');
    } finally {
      setBereavementBusy(false);
      setBereavementConfirm(false);
    }
  }

  // T24: Diaspora Mode
  const [diasporaMode, setDiasporaMode] = useState(false);

  // T28: Vault Export
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    const vid = getDevVaultId();
    if (!vid) return;
    setExporting(true);
    try {
      const res = await apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vid}&pageSize=200`);
      const exportData = {
        exportedAt: new Date().toISOString(),
        vaultId: vid,
        totalMemories: res.data.total,
        memories: res.data.items,
        _note: 'EchoVault Vault Export — v1. Encrypted content is not included in this export.',
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `echovault-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Non-fatal
    } finally {
      setExporting(false);
    }
  }

  // One effect per concern, each with an honest dependency list. These were a
  // single mount-only effect whose dependency array lied about what it read.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    // Read the real bereavement flag. The toggle used to be local state only, so
    // it could disagree with the server in both directions.
    if (!vaultId) return;
    apiGet<{ success: boolean; data: { isInBereavementMode: boolean } }>(`/api/v1/vaults/${vaultId}`)
      .then((res) => setBereavementMode(res.data.isInBereavementMode))
      .catch(() => { /* leave the toggle off; the API is the source of truth */ });
  }, [vaultId]);

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  }

  function handleSignOut() {
    clearDevSession();
    router.push('/');
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          Settings
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {session?.name} · {session?.email}
        </p>
      </div>

      {/* Vault info */}
      <div className="mb-6 p-4 rounded-2xl border text-xs" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
        <p className="font-medium mb-1" style={{ color: 'var(--foreground)' }}>Current Session</p>
        <p>Vault ID: <code className="font-mono">{vaultId}</code></p>
        <p className="mt-1">Running in local dev mode — no cloud sync</p>
      </div>

      {/* ── Appearance ─────────────────────────────────── */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Appearance
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            className="flex items-center gap-4 p-4 cursor-pointer transition-colors hover:bg-white/[0.02]"
            style={{ background: 'var(--surface)' }}
            onClick={toggleTheme}
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(201,168,76,0.08)' }}>
              {theme === 'dark'
                ? <Moon size={15} style={{ color: 'var(--accent-gold)' }} />
                : <Sun size={15} style={{ color: 'var(--accent-gold)' }} />}
            </div>
            <div className="flex-1">
              <p className="text-sm" style={{ color: 'var(--foreground)' }}>Theme</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {theme === 'dark' ? 'Dark mode (warm dark)' : 'Light mode (warm light)'}
              </p>
            </div>
            {/* Toggle pill */}
            <div
              className="relative w-11 h-6 rounded-full transition-colors flex-shrink-0"
              style={{ background: theme === 'light' ? 'var(--accent-gold)' : 'var(--border-warm)' }}
            >
              <div
                className="absolute top-0.5 w-5 h-5 rounded-full transition-all"
                style={{
                  left: theme === 'light' ? '22px' : '2px',
                  background: theme === 'light' ? '#0d0d0d' : 'var(--text-muted)',
                }}
              />
            </div>
          </button>
        </div>
      </div>

      {/* ── Privacy & Security ─────────────────────────── */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Privacy & Security
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {[
            { icon: Shield, label: 'Client-held encryption', desc: 'Design and independent review required', badge: 'Planned', badgeColor: 'var(--text-muted)' },
            { icon: Lock, label: 'Two-Factor Authentication', desc: 'Protect your vault with TOTP', badge: 'V1', badgeColor: 'var(--text-muted)' },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-4 p-4 cursor-default transition-colors hover:bg-white/[0.02]"
                style={{ borderTop: i > 0 ? '1px solid var(--border)' : 'none', background: 'var(--surface)' }}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(201,168,76,0.08)' }}>
                  <Icon size={15} style={{ color: 'var(--accent-gold)' }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm" style={{ color: 'var(--foreground)' }}>{item.label}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.desc}</p>
                </div>
                <span className="text-xs" style={{ color: item.badgeColor }}>{item.badge}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* T19 — Memory Guardian Setup */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Memory Guardian
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="p-4">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(201,168,76,0.08)' }}>
                <UserCheck size={15} style={{ color: 'var(--accent-gold)' }} />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Designate a Guardian</p>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Concept prototype only. Saving an email here does not configure post-death access, identity verification, notification, or legal authority.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="guardian@email.com"
                value={guardianEmail}
                onChange={(e) => { setGuardianEmail(e.target.value); setGuardianSaved(false); }}
                className="flex-1 text-sm px-3 py-2 rounded-xl border outline-none"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
              />
              <button
                onClick={() => { if (guardianEmail.includes('@')) setGuardianSaved(true); }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-colors"
                style={{ background: guardianSaved ? 'rgba(76,175,114,0.15)' : 'var(--accent-gold)', color: guardianSaved ? '#4caf72' : '#0d0d0d' }}
              >
                {guardianSaved ? <><CheckCircle2 size={12} /> Preview saved</> : 'Preview'}
              </button>
            </div>
            {guardianSaved && (
              <p className="text-xs mt-2" style={{ color: '#4caf72' }}>
                ✓ {guardianEmail} is held in this screen&apos;s local prototype state only
              </p>
            )}
          </div>
        </div>
      </div>

      {/* T20 — Bereavement Mode */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Bereavement Mode
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: bereavementMode ? 'rgba(232,80,48,0.3)' : 'var(--border)', background: 'var(--surface)' }}>
          <div className="p-4">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(232,80,48,0.08)' }}>
                <HeartHandshake size={15} style={{ color: '#e85030' }} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Bereavement Mode</p>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Blocks memory deletion for this vault. Enforced by the API, and reversible here by an owner or guardian. Guardian approval workflow and notifications are not implemented.
                </p>
              </div>
              {/* Toggle */}
              <button
                disabled={bereavementBusy}
                onClick={() => {
                  if (!bereavementMode) setBereavementConfirm(true);
                  else void setBereavement(false);
                }}
                aria-label={bereavementMode ? 'Lift bereavement mode' : 'Activate bereavement mode'}
                className="relative w-11 h-6 rounded-full transition-colors flex-shrink-0"
                style={{ background: bereavementMode ? '#e85030' : 'var(--border-warm)', opacity: bereavementBusy ? 0.6 : 1 }}
              >
                <div className="absolute top-0.5 w-5 h-5 rounded-full transition-all"
                  style={{ left: bereavementMode ? '22px' : '2px', background: bereavementMode ? '#fff' : 'var(--text-muted)' }} />
              </button>
            </div>
            {bereavementConfirm && !bereavementMode && (
              <div className="mt-3 p-3 rounded-xl border" style={{ borderColor: 'rgba(232,80,48,0.2)', background: 'rgba(232,80,48,0.04)' }}>
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle size={13} style={{ color: '#e85030' }} />
                  <span className="text-xs font-medium" style={{ color: '#e85030' }}>Are you sure?</span>
                </div>
                <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                  While bereavement mode is active nobody can delete memories from this vault. An owner or guardian can lift it again from this screen.
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setBereavementConfirm(false)} className="flex-1 py-1.5 rounded-lg text-xs border"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                    Cancel
                  </button>
                  <button onClick={() => void setBereavement(true)} disabled={bereavementBusy}
                    className="flex-1 py-1.5 rounded-lg text-xs font-medium"
                    style={{ background: '#e85030', color: '#fff', opacity: bereavementBusy ? 0.6 : 1 }}>
                    {bereavementBusy ? 'Applying…' : 'Activate Bereavement Mode'}
                  </button>
                </div>
              </div>
            )}
            {bereavementMode && (
              <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: '#e85030' }}>
                <AlertCircle size={12} />
                <span>Bereavement mode active — memory deletion is blocked for this vault</span>
              </div>
            )}
            {bereavementError && (
              <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: '#e85030' }}>
                <AlertCircle size={12} />
                <span>{bereavementError}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Vault ──────────────────────────────────────── */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Vault
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {/* T28 — Export button (real) */}
          <button
            onClick={handleExport}
            disabled={exporting}
            className="w-full flex items-center gap-4 p-4 transition-colors hover:bg-white/[0.02] text-left"
            style={{ background: 'var(--surface)' }}
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(201,168,76,0.08)' }}>
              <Download size={15} style={{ color: 'var(--accent-gold)' }} />
            </div>
            <div className="flex-1">
              <p className="text-sm" style={{ color: 'var(--foreground)' }}>Export My Data</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Download a JSON copy of your vault metadata</p>
            </div>
            <span className="text-xs" style={{ color: 'var(--accent-gold)' }}>
              {exporting ? 'Exporting…' : 'Download'}
            </span>
          </button>
          {/* T24 — Diaspora Mode toggle */}
          <button
            onClick={() => setDiasporaMode(!diasporaMode)}
            className="w-full flex items-center gap-4 p-4 border-t transition-colors hover:bg-white/[0.02] text-left"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(201,168,76,0.08)' }}>
              <Plane size={15} style={{ color: 'var(--accent-gold)' }} />
            </div>
            <div className="flex-1">
              <p className="text-sm" style={{ color: 'var(--foreground)' }}>Diaspora Mode</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {diasporaMode ? 'Active — memories tagged as Home or Journey' : 'Tag memories as Home vs Journey — the story of migration'}
              </p>
            </div>
            <div className="relative w-11 h-6 rounded-full transition-colors flex-shrink-0"
              style={{ background: diasporaMode ? 'var(--accent-gold)' : 'var(--border-warm)' }}>
              <div className="absolute top-0.5 w-5 h-5 rounded-full transition-all"
                style={{ left: diasporaMode ? '22px' : '2px', background: diasporaMode ? '#0d0d0d' : 'var(--text-muted)' }} />
            </div>
          </button>
          {[
            { icon: Globe, label: 'Default Narration Language', desc: 'Nepali (नेपाली)', badge: 'Change', badgeColor: 'var(--accent-gold)' },
            { icon: Bell, label: 'Memory Reminders', desc: 'Get nudged to record more stories', badge: 'V1', badgeColor: 'var(--text-muted)' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-4 p-4 cursor-default transition-colors hover:bg-white/[0.02] border-t"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(201,168,76,0.08)' }}>
                  <Icon size={15} style={{ color: 'var(--accent-gold)' }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm" style={{ color: 'var(--foreground)' }}>{item.label}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.desc}</p>
                </div>
                <span className="text-xs" style={{ color: item.badgeColor }}>{item.badge}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Danger Zone ────────────────────────────────── */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Danger Zone
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-4 p-4 cursor-default" style={{ background: 'var(--surface)' }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(232,80,48,0.08)' }}>
              <Trash2 size={15} style={{ color: '#e85030' }} />
            </div>
            <div className="flex-1">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Delete Vault</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Not available yet. Vault deletion has no implementation, so this control does nothing —
                it is shown so the gap is visible rather than hidden. Delete memories individually, or
                export first. See ADR-0004.
              </p>
            </div>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Not implemented</span>
          </div>
        </div>
      </div>

      {/* Sign out */}
      <button
        onClick={handleSignOut}
        className="flex items-center gap-3 w-full p-4 rounded-2xl border text-sm transition-colors text-left"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <LogOut size={16} />
        Sign out
      </button>
    </div>
  );
}
