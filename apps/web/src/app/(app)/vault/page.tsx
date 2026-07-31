'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Clock, Mic, Image as ImageIcon, Lock, Users, Plus, ChevronRight, Activity } from 'lucide-react';
import { apiGet, getDevVaultId, getDevSession } from '@/lib/devSession';

interface MemoryListData {
  success: boolean;
  data: { items: { memorizedAt: string; hasAudio: boolean; transcriptAvailable: boolean }[]; total: number };
}

/**
 * T23 — Memory Health Score
 * Scores the vault on: total memories, audio coverage, decade coverage, transcript coverage.
 * Returns 0–100.
 */
function computeHealthScore(
  total: number,
  withAudio: number,
  decades: number,
  withTranscript: number
): { score: number; grade: string; gradeColor: string; tips: string[] } {
  const tips: string[] = [];
  // Scoring
  let score = 0;
  // 0–30: raw memory count (up to 30 memories = full 30 pts)
  score += Math.min(30, total);
  // 0–25: audio coverage (% of memories with audio × 25)
  const audioPct = total > 0 ? withAudio / total : 0;
  score += Math.round(audioPct * 25);
  // 0–25: decade coverage (1 pt per covered decade, capped at 25)
  score += Math.min(25, decades * 5);
  // 0–20: transcript coverage
  const transcriptPct = total > 0 ? withTranscript / total : 0;
  score += Math.round(transcriptPct * 20);

  if (total < 5) tips.push('Add more memories — you only have ' + total + '.');
  if (audioPct < 0.3) tips.push('Record more audio stories — voices are irreplaceable.');
  if (decades < 3) tips.push('Cover more decades — ask about the 70s, 80s, 90s.');

  const grade = score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Getting Started';
  const gradeColor = score >= 80 ? '#4caf72' : score >= 60 ? 'var(--accent-gold)' : score >= 40 ? '#f59e0b' : 'var(--text-muted)';
  return { score: Math.min(100, score), grade, gradeColor, tips };
}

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
  const [healthData, setHealthData] = useState<{ score: number; grade: string; gradeColor: string; tips: string[] } | null>(null);
  const session = typeof window !== 'undefined' ? getDevSession() : null;

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    Promise.all([
      apiGet<{ success: boolean; data: VaultData }>(`/api/v1/vaults/${vaultId}`),
      apiGet<MemoryListData>(`/api/v1/memories?vaultId=${vaultId}&pageSize=50`),
    ]).then(([vaultRes, memRes]) => {
      setVault(vaultRes.data);
      // T23: compute health score
      const items = memRes.data.items;
      const withAudio = items.filter((m) => m.hasAudio).length;
      const withTranscript = items.filter((m) => m.transcriptAvailable).length;
      const decades = new Set(items.map((m) => Math.floor(new Date(m.memorizedAt).getFullYear() / 10))).size;
      setHealthData(computeHealthScore(items.length, withAudio, decades, withTranscript));
      setLoading(false);
    }).catch(() => setLoading(false));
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

      {/* T23 — Memory Health Score */}
      {healthData && (
        <div className="mt-8 p-5 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Activity size={15} style={{ color: 'var(--accent-gold)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Memory Health Score</span>
            <span className="ml-auto text-lg font-bold tabular-nums" style={{ color: healthData.gradeColor }}>
              {healthData.score}/100
            </span>
          </div>
          {/* Score bar */}
          <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: 'var(--border)' }}>
            <div className="h-full rounded-full transition-all duration-500"
              style={{ width: `${healthData.score}%`, background: healthData.gradeColor }} />
          </div>
          <p className="text-xs mb-3" style={{ color: healthData.gradeColor, fontWeight: 600 }}>{healthData.grade}</p>
          {healthData.tips.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {healthData.tips.map((tip) => (
                <p key={tip} className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}>
                  <span>→</span> {tip}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick links to new features */}
      <div className="mt-6 grid grid-cols-2 gap-3">
        {[
          { href: '/vault/import', label: '📥 Bulk Import', desc: 'Upload multiple files' },
          { href: '/interview', label: '🎙 Memory Interview', desc: 'AI-guided questions' },
          { href: '/legacy', label: '💌 Last Message', desc: 'The Last Memory Protocol' },
          { href: '/family/merge', label: '👨‍👩‍👧 Family View', desc: 'Merge all timelines' },
        ].map(({ href, label, desc }) => (
          <Link key={href} href={href}
            className="p-4 rounded-2xl border transition-all memory-glow"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <p className="text-sm font-medium mb-1" style={{ color: 'var(--foreground)' }}>{label}</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
