'use client';

import { useRouter } from 'next/navigation';
import { Shield, Bell, Download, Trash2, Lock, Globe, ChevronRight, LogOut } from 'lucide-react';
import { clearDevSession, getDevSession, getDevVaultId } from '@/lib/devSession';

export default function SettingsPage() {
  const router = useRouter();
  const session = typeof window !== 'undefined' ? getDevSession() : null;
  const vaultId = typeof window !== 'undefined' ? getDevVaultId() : null;

  function handleSignOut() {
    clearDevSession();
    router.push('/');
  }

  const sections = [
    {
      title: 'Privacy & Security',
      items: [
        { icon: Shield, label: 'Encryption', desc: 'AES-256-GCM · Zero-knowledge', badge: 'Active', badgeColor: '#4caf72' },
        { icon: Lock, label: 'Two-Factor Authentication', desc: 'Protect your vault with TOTP', badge: 'Coming V1', badgeColor: 'var(--text-muted)' },
      ],
    },
    {
      title: 'Vault',
      items: [
        { icon: Download, label: 'Export My Data', desc: 'Download a full copy of your vault', badge: 'Coming V1', badgeColor: 'var(--text-muted)' },
        { icon: Globe, label: 'Default Narration Language', desc: 'Nepali (नेपाली)', badge: 'Change', badgeColor: 'var(--accent-gold)' },
        { icon: Bell, label: 'Memory Reminders', desc: 'Get nudged to record more stories', badge: 'Coming V1', badgeColor: 'var(--text-muted)' },
      ],
    },
    {
      title: 'Danger Zone',
      items: [
        { icon: Trash2, label: 'Delete Vault', desc: 'Permanently erase all memories', badge: 'Irreversible', badgeColor: '#e85030', danger: true },
      ],
    },
  ];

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

      {/* Dev mode info */}
      <div className="mb-6 p-4 rounded-2xl border text-xs" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
        <p className="font-medium mb-1" style={{ color: 'var(--foreground)' }}>Current Session</p>
        <p>Vault ID: <code className="font-mono">{vaultId}</code></p>
        <p className="mt-1">Running in local dev mode — no cloud sync</p>
      </div>

      {sections.map((section) => (
        <div key={section.title} className="mb-6">
          <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
            {section.title}
          </p>
          <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            {section.items.map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-4 p-4 cursor-default transition-colors hover:bg-white/[0.02]"
                  style={{
                    borderTop: i > 0 ? '1px solid var(--border)' : 'none',
                    background: 'var(--surface)',
                  }}
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.08)' }}>
                    <Icon size={15} style={{ color: (item as { danger?: boolean }).danger ? '#e85030' : 'var(--accent-gold)' }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm" style={{ color: (item as { danger?: boolean }).danger ? '#e85030' : 'var(--foreground)' }}>{item.label}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.desc}</p>
                  </div>
                  <span className="text-xs" style={{ color: item.badgeColor }}>{item.badge}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}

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
