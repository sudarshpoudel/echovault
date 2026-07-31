/**
 * T18 — Person Timeline
 * Shows all memories associated with a specific person, in chronological order.
 * Person name is matched heuristically against memory titles.
 */
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Mic, Clock, AlertCircle } from 'lucide-react';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  city: string | null;
  country: string | null;
  status: string;
  hasAudio: boolean;
}

interface MemoryListResponse {
  success: boolean;
  data: { items: Memory[]; total: number; hasNextPage: boolean };
}

export default function PersonTimelinePage() {
  const params = useParams();
  const router = useRouter();
  const name = decodeURIComponent((params?.name as string) ?? '');
  const displayName = name.charAt(0).toUpperCase() + name.slice(1);

  const [allMemories, setAllMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vaultId}&pageSize=50`)
      .then((r) => { setAllMemories(r.data.items); setLoading(false); })
      .catch((e) => { setError(e instanceof Error ? e.message : 'Failed to load'); setLoading(false); });
  }, [router]);

  const personMemories = useMemo(() => {
    if (name === 'all memories') return allMemories;
    return allMemories.filter((m) => m.encryptedTitle.toLowerCase().includes(name.toLowerCase()));
  }, [allMemories, name]);

  const sorted = useMemo(
    () => [...personMemories].sort((a, b) => new Date(a.memorizedAt).getTime() - new Date(b.memorizedAt).getTime()),
    [personMemories]
  );

  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        Loading {displayName}&apos;s timeline…
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      {/* Back */}
      <Link href="/vault/albums" className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors"
        style={{ color: 'var(--text-muted)' }}>
        <ChevronLeft size={16} /> All Albums
      </Link>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
            style={{ background: 'rgba(201,168,76,0.1)' }}>👤</div>
          <div>
            <h1 className="text-3xl font-bold" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
              {displayName}
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {sorted.length} memor{sorted.length !== 1 ? 'ies' : 'y'}
              {sorted.length > 0 ? ` · ${new Date(sorted[0].memorizedAt).getFullYear()} — ${new Date(sorted[sorted.length - 1].memorizedAt).getFullYear()}` : ''}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2 px-4 py-3 rounded-xl text-sm"
          style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="text-4xl mb-3">🔍</div>
          <p className="text-base font-medium mb-2" style={{ color: 'var(--foreground)' }}>No memories found for {displayName}</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Memories mentioning &quot;{name}&quot; in their title will appear here.
          </p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-5 top-0 bottom-0 w-px" style={{ background: 'var(--border-warm)' }} />

          <div className="flex flex-col gap-6">
            {sorted.map((memory, idx) => {
              const year = new Date(memory.memorizedAt).getFullYear();
              const prevYear = idx > 0 ? new Date(sorted[idx - 1].memorizedAt).getFullYear() : null;
              const showYearMarker = prevYear !== year;
              return (
                <div key={memory.id}>
                  {/* Year marker */}
                  {showYearMarker && (
                    <div className="flex items-center gap-3 mb-3 pl-14">
                      <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }}>{year}</span>
                      <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                    </div>
                  )}

                  {/* Memory card */}
                  <div className="flex items-start gap-4">
                    {/* Timeline dot */}
                    <div className="relative flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center z-10"
                      style={{ background: 'var(--surface)', border: '2px solid var(--border-warm)' }}>
                      {memory.hasAudio
                        ? <Mic size={14} style={{ color: 'var(--accent-gold)' }} />
                        : <Clock size={14} style={{ color: 'var(--text-muted)' }} />}
                    </div>

                    <Link
                      href={`/vault/memory/${memory.id}`}
                      className="flex-1 p-4 rounded-2xl border transition-all memory-glow"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <p className="text-sm font-medium mb-1" style={{ color: 'var(--foreground)' }}>
                        {memory.encryptedTitle}
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span>{new Date(memory.memorizedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}</span>
                        {memory.city && <span>· 📍 {memory.city}{memory.country ? `, ${memory.country}` : ''}</span>}
                        <span className="ml-auto px-2 py-0.5 rounded-full"
                          style={{ background: memory.status === 'READY' ? 'rgba(76,175,114,0.1)' : 'rgba(201,168,76,0.1)', color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)' }}>
                          {memory.status === 'READY' ? '● Ready' : `● ${memory.status}`}
                        </span>
                      </div>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
