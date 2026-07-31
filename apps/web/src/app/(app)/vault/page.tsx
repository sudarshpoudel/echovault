'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Clock, Mic, Image as ImageIcon, Lock, Users, Plus, ChevronRight } from 'lucide-react';
import { apiGet, getDevVaultId, getDevSession } from '@/lib/devSession';

interface VaultData {
  id: string;
  encryptedName: string;
  storageUsedBytes: number;
  _count: { members: number; memories: number };
}

export default function VaultPage() {
  const router = useRouter();
  const [vault, setVault] = useState<VaultData | null>(null);
  const [loading, setLoading] = useState(true);
  const session = typeof window !== 'undefined' ? getDevSession() : null;

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<{ success: boolean; data: VaultData }>(`/api/v1/vaults/${vaultId}`)
      .then((r) => { setVault(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [router]);

  const storageMB = vault ? (vault.storageUsedBytes / 1024 / 1024).toFixed(1) : '0';
  const storagePercent = vault ? Math.min((vault.storageUsedBytes / (50 * 1024 * 1024 * 1024)) * 100, 100) : 0;

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          {session?.name ? `${session.name}'s Vault` : 'My Vault'}
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Everything you've preserved, in one place.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Memories', value: loading ? '–' : String(vault?._count.memories ?? 0), icon: Mic },
          { label: 'Family Members', value: loading ? '–' : String(vault?._count.members ?? 0), icon: Users },
          { label: 'Storage Used', value: `${storageMB} MB`, icon: null },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="p-5 rounded-2xl border text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            {Icon && <Icon size={18} style={{ color: 'var(--accent-gold)', margin: '0 auto 8px' }} />}
            <p className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>{value}</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p>
          </div>
        ))}
      </div>

      {/* Storage bar */}
      <div className="mb-8 p-5 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm" style={{ color: 'var(--foreground)' }}>Storage</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{storageMB} MB of 50 GB free</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${storagePercent}%`, background: 'var(--accent-gold)' }} />
        </div>
      </div>

      {/* Quick links */}
      <div className="flex flex-col gap-3">
        {[
          { href: '/vault/timeline', icon: Clock, label: 'Browse Timeline', desc: 'All memories by decade' },
          { href: '/record', icon: Mic, label: 'Record a Memory', desc: 'Capture a new story' },
          { href: '/family', icon: Users, label: 'Family Members', desc: `${vault?._count.members ?? 0} members in this vault` },
        ].map(({ href, icon: Icon, label, desc }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-4 p-5 rounded-2xl border memory-glow transition-all"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.12)' }}>
              <Icon size={18} style={{ color: 'var(--accent-gold)' }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{label}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{desc}</p>
            </div>
            <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
          </Link>
        ))}
      </div>

      {/* Coming soon */}
      <div className="mt-8 p-5 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'rgba(201,168,76,0.03)' }}>
        <p className="text-xs font-medium mb-3" style={{ color: 'var(--accent-gold)' }}>Coming soon</p>
        <div className="flex flex-col gap-2">
          {[
            { icon: Lock, text: 'Time-locked memories — seal a story for future generations' },
            { icon: ImageIcon, text: 'Memory Map — see your family history on a world map' },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Icon size={13} style={{ color: 'var(--border-warm)' }} />
              {text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
