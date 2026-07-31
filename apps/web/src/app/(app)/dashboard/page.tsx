'use client';

/**
 * Dashboard — real data from API, dev mode
 */

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Clock, Mic, ImageIcon, ArrowRight, Plus, Zap, Sparkles, AlertTriangle } from 'lucide-react';
import { getDevSession, getDevVaultId, clearDevSession, apiGet } from '@/lib/devSession';
import OnboardingModal, { useOnboardingState } from '@/components/OnboardingModal';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  status: string;
  transcriptAvailable: boolean;
  hasAudio: boolean;
}

interface MemoryListResponse {
  success: boolean;
  data: {
    items: Memory[];
    total: number;
    page: number;
    pageSize: number;
    hasNextPage: boolean;
  };
}

interface VaultResponse {
  success: boolean;
  data: {
    id: string;
    encryptedName: string;
    storageUsedBytes: number;
    _count: { members: number; memories: number };
  };
}

/**
 * T16 — Memory Gap Detector
 * Finds decades/years with no memories and surfaces them as gentle nudges.
 */
function detectMemoryGaps(memories: Memory[]): { decade: string; decadeStart: number }[] {
  if (memories.length === 0) return [];
  const years = memories.map((m) => new Date(m.memorizedAt).getFullYear());
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const coveredDecades = new Set(years.map((y) => Math.floor(y / 10) * 10));
  const gaps: { decade: string; decadeStart: number }[] = [];
  for (let d = Math.floor(minYear / 10) * 10; d <= Math.floor(maxYear / 10) * 10; d += 10) {
    if (!coveredDecades.has(d)) gaps.push({ decade: `${d}s`, decadeStart: d });
  }
  return gaps.slice(0, 3); // show at most 3 gap nudges
}

/** Returns memories whose month+day match today — "This Day in Years Past" */
function findThisDayMemories(memories: Memory[]): Memory[] {
  const now = new Date();
  const m = now.getMonth();
  const d = now.getDate();
  return memories.filter((mem) => {
    const dt = new Date(mem.memorizedAt);
    return dt.getMonth() === m && dt.getDate() === d && dt.getFullYear() !== now.getFullYear();
  });
}

export default function DashboardPage() {
  const router = useRouter();
  const { show: showOnboarding, dismiss: dismissOnboarding } = useOnboardingState();
  const [session, setSession] = useState<{ name: string } | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [vault, setVault] = useState<VaultResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // T16: memoized gap detection (only runs when memories change)
  const memoryGaps = useMemo(() => detectMemoryGaps(memories), [memories]);

  useEffect(() => {
    const s = getDevSession();
    const vaultId = getDevVaultId();

    if (!s || !vaultId) {
      router.push('/signup');
      return;
    }

    setSession(s);

    async function load() {
      try {
        const [vaultRes, memoriesRes] = await Promise.all([
          apiGet<VaultResponse>(`/api/v1/vaults/${vaultId}`),
          apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vaultId}&pageSize=10`),
        ]);
        setVault(vaultRes.data);
        setMemories(memoriesRes.data.items);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load vault data');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router]);

  function handleSignOut() {
    clearDevSession();
    router.push('/');
  }

  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        Loading your vault...
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-4xl">

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Welcome, {session?.name} 👋
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {vault ? `${vault._count.memories} memor${vault._count.memories === 1 ? 'y' : 'ies'} · ${vault._count.members} member${vault._count.members === 1 ? '' : 's'}` : 'Your vault is ready'}
          </p>
        </div>
        <button onClick={handleSignOut} className="text-xs px-3 py-1.5 rounded-lg" style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
          Sign out
        </button>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-10">
        <Link
          href="/record"
          className="flex items-center gap-3 p-4 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <Mic size={18} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Record</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Voice or story</p>
          </div>
        </Link>

        <Link
          href="/vault/timeline"
          className="flex items-center gap-3 p-4 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <Clock size={18} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Timeline</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Browse all</p>
          </div>
        </Link>

        <Link
          href="/map"
          className="flex items-center gap-3 p-4 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <ImageIcon size={18} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Map</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>World pins</p>
          </div>
        </Link>

        <Link
          href="/family"
          className="flex items-center gap-3 p-4 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <Plus size={18} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Family</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Invite members</p>
          </div>
        </Link>

        {/* T10 — Before I Forget quick-capture button */}
        <Link
          href="/record?quick=1"
          className="flex items-center gap-3 p-4 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border-warm)' }}
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'var(--accent-gold)' }}>
            <Zap size={18} style={{ color: '#0d0d0d' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Quick Capture</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Before I Forget</p>
          </div>
        </Link>
      </div>

      {/* T09 — This Day in Memory widget */}
      {(() => {
        const thisDayMems = findThisDayMemories(memories);
        if (thisDayMems.length === 0) return null;
        return (
          <div className="mb-8 p-5 rounded-2xl border" style={{ background: 'rgba(201,168,76,0.04)', borderColor: 'var(--border-warm)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles size={15} style={{ color: 'var(--accent-gold)' }} />
              <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>On this day</span>
              <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
                {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {thisDayMems.slice(0, 3).map((m) => {
                const year = new Date(m.memorizedAt).getFullYear();
                const yearsAgo = new Date().getFullYear() - year;
                return (
                  <Link
                    key={m.id}
                    href={`/vault/memory/${m.id}`}
                    className="flex items-center gap-3 p-3 rounded-xl border transition-all memory-glow"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold" style={{ background: 'rgba(201,168,76,0.12)', color: 'var(--accent-gold)' }}>
                      {year}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--foreground)' }}>{m.encryptedTitle}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{yearsAgo} year{yearsAgo !== 1 ? 's' : ''} ago</p>
                    </div>
                    <Mic size={12} style={{ color: m.hasAudio ? 'var(--accent-gold)' : 'var(--border)', flexShrink: 0 }} />
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* T16 — Memory Gap Detector */}
      {memoryGaps.length > 0 && (
        <div className="mb-8 p-5 rounded-2xl border" style={{ background: 'rgba(232,80,48,0.03)', borderColor: 'rgba(232,80,48,0.15)' }}>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={14} style={{ color: '#e85030' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Memory Gaps Detected</span>
          </div>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            These decades have no memories yet. Every decade holds stories worth keeping.
          </p>
          <div className="flex flex-wrap gap-2">
            {memoryGaps.map((gap) => (
              <Link
                key={gap.decadeStart}
                href={`/record?dateInput=${gap.decadeStart}`}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs transition-colors"
                style={{ borderColor: 'rgba(232,80,48,0.2)', color: 'var(--foreground)', background: 'rgba(232,80,48,0.04)' }}
              >
                <span className="font-bold" style={{ color: '#e85030' }}>{gap.decade}</span>
                <span style={{ color: 'var(--text-muted)' }}>— no memories</span>
                <span style={{ color: 'var(--accent-gold)' }}>+ Record →</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Memories */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
            Your Memories
          </h2>
          <Link href="/vault/timeline" className="flex items-center gap-1 text-sm" style={{ color: 'var(--accent-gold)' }}>
            View all <ArrowRight size={14} />
          </Link>
        </div>

        {memories.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <div className="text-4xl mb-4">🎙</div>
            <p className="text-base font-medium mb-2" style={{ color: 'var(--foreground)' }}>No memories yet</p>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              Record the first story — your parent&apos;s voice, a childhood memory, a moment worth keeping.
            </p>
            <Link
              href="/record"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
            >
              <Plus size={16} /> Record First Memory
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {memories.map((memory) => {
              const year = new Date(memory.memorizedAt).getFullYear();
              return (
                <Link
                  key={memory.id}
                  href={`/vault/memory/${memory.id}`}
                  className="flex items-start gap-4 p-5 rounded-2xl border transition-all memory-glow"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center border text-xs font-bold"
                    style={{ borderColor: 'var(--border-warm)', color: 'var(--accent-gold)', background: 'rgba(201,168,76,0.06)' }}>
                    {year}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium mb-1 truncate" style={{ color: 'var(--foreground)' }}>
                      {memory.encryptedTitle}
                    </p>
                    <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className="px-2 py-0.5 rounded-full text-xs"
                        style={{ background: memory.status === 'READY' ? 'rgba(76,175,114,0.1)' : 'rgba(201,168,76,0.1)', color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)' }}>
                        {memory.status === 'READY' ? '● Ready' : memory.status === 'PROCESSING' ? '● Processing' : memory.status}
                      </span>
                      {memory.transcriptAvailable && <span>· Transcript</span>}
                    </div>
                  </div>
                  <Mic size={14} style={{ color: memory.hasAudio ? 'var(--accent-gold)' : 'var(--text-muted)', flexShrink: 0, marginTop: 4 }} />
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Onboarding modal — shown once to new users */}
      {showOnboarding && <OnboardingModal onDismiss={dismissOnboarding} />}
    </div>
  );
}
