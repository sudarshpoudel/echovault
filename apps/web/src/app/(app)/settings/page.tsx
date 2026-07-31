'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Bell, Download, Trash2, Lock, Globe, Sun, Moon, LogOut } from 'lucide-react';
import { clearDevSession, getDevSession, getDevVaultId } from '@/lib/devSession';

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
  const [session, setSession] = useState<{ name: string; email: string } | null>(null);
  const [vaultId, setVaultId] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    setSession(getDevSession() as { name: string; email: string } | null);
    setVaultId(getDevVaultId());
    const stored = getStoredTheme();
    setTheme(stored);
    applyTheme(stored);
  }, []);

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
          <div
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
          </div>
        </div>
      </div>

      {/* ── Privacy & Security ─────────────────────────── */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Privacy & Security
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {[
            { icon: Shield, label: 'Encryption', desc: 'AES-256-GCM · Zero-knowledge', badge: 'Active', badgeColor: '#4caf72' },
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

      {/* ── Vault ──────────────────────────────────────── */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Vault
        </p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {[
            { icon: Download, label: 'Export My Data', desc: 'Download a full copy of your vault', badge: 'V1', badgeColor: 'var(--text-muted)' },
            { icon: Globe, label: 'Default Narration Language', desc: 'Nepali (नेपाली)', badge: 'Change', badgeColor: 'var(--accent-gold)' },
            { icon: Bell, label: 'Memory Reminders', desc: 'Get nudged to record more stories', badge: 'V1', badgeColor: 'var(--text-muted)' },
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
              <p className="text-sm" style={{ color: '#e85030' }}>Delete Vault</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Permanently erase all memories</p>
            </div>
            <span className="text-xs" style={{ color: '#e85030' }}>Irreversible</span>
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
