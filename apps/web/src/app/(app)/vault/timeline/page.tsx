/**
 * Memory Timeline — chronological view of all memories in a vault.
 * Groups memories by decade, fetched from the real API.
 * Client component so we can read vault ID from localStorage.
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Clock, MapPin, Plus, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  city: string | null;
  country: string | null;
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

interface DecadeGroup {
  decade: string;
  decadeStart: number;
  memories: Memory[];
}

/** Group memories by decade, sorted newest first within each group */
function groupByDecade(memories: Memory[]): DecadeGroup[] {
  const map = new Map<number, Memory[]>();

  for (const m of memories) {
    const year = new Date(m.memorizedAt).getFullYear();
    const decadeStart = Math.floor(year / 10) * 10;
    if (!map.has(decadeStart)) map.set(decadeStart, []);
    map.get(decadeStart)!.push(m);
  }

  // Sort decades newest first
  const sorted = Array.from(map.entries())
    .sort(([a], [b]) => b - a)
    .map(([decadeStart, mems]) => ({
      decade: `${decadeStart}s`,
      decadeStart,
      memories: mems.sort(
        (a, b) => new Date(b.memorizedAt).getTime() - new Date(a.memorizedAt).getTime()
      ),
    }));

  return sorted;
}

export default function TimelinePage() {
  const router = useRouter();
  const [groups, setGroups] = useState<DecadeGroup[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }

    async function load(pageNum: number) {
      setLoading(true);
      try {
        const res = await apiGet<MemoryListResponse>(
          `/api/v1/memories?vaultId=${vaultId}&pageSize=50&page=${pageNum}`
        );
        setTotal(res.data.total);
        setHasNextPage(res.data.hasNextPage);

        if (pageNum === 1) {
          setGroups(groupByDecade(res.data.items));
        } else {
          // Append and re-group all items
          setGroups((prev) => {
            const existing = prev.flatMap((g) => g.memories);
            return groupByDecade([...existing, ...res.data.items]);
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load timeline');
      } finally {
        setLoading(false);
      }
    }

    load(page);
  }, [router, page]);

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
            Family Timeline
          </h1>
          <p style={{ color: 'var(--text-muted)' }}>
            {loading && !groups.length ? 'Loading your memories...' : `${total} memor${total === 1 ? 'y' : 'ies'} preserved`}
          </p>
        </div>
        <Link
          href="/record"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium"
          style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
        >
          <Plus size={15} /> Add Memory
        </Link>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl flex items-start gap-3 text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && groups.length === 0 && (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 rounded-2xl animate-pulse" style={{ background: 'var(--surface)' }} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && groups.length === 0 && !error && (
        <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="text-4xl mb-4">📅</div>
          <p className="text-base font-medium mb-2" style={{ color: 'var(--foreground)' }}>No memories yet</p>
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
            Your timeline will grow with each story you record.
          </p>
          <Link
            href="/record"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Plus size={16} /> Record First Memory
          </Link>
        </div>
      )}

      {/* Timeline */}
      {groups.length > 0 && (
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-[27px] top-4 bottom-4 w-0.5 timeline-line" />

          <div className="flex flex-col gap-12">
            {groups.map(({ decade, decadeStart, memories: decadeMemories }) => (
              <div key={decadeStart}>
                {/* Decade header */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-14 h-14 rounded-full flex items-center justify-center text-sm font-bold z-10 border-2 flex-shrink-0" style={{ background: 'var(--background)', borderColor: 'var(--accent-gold)', color: 'var(--accent-gold)' }}>
                    {decade.slice(0, 4)}
                  </div>
                  <h2 className="text-xl font-semibold" style={{ color: 'var(--foreground)' }}>
                    {decade}
                    <span className="ml-2 text-sm font-normal" style={{ color: 'var(--text-muted)' }}>
                      ({decadeMemories.length} memor{decadeMemories.length === 1 ? 'y' : 'ies'})
                    </span>
                  </h2>
                </div>

                {/* Memories in decade */}
                <div className="ml-20 flex flex-col gap-4">
                  {decadeMemories.map((memory) => {
                    const year = new Date(memory.memorizedAt).getFullYear();
                    const locationLabel = [memory.city, memory.country].filter(Boolean).join(', ');

                    return (
                      <Link
                        key={memory.id}
                        href={`/vault/memory/${memory.id}`}
                        className="memory-glow p-5 rounded-2xl border flex items-start gap-4 transition-all"
                        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium mb-1.5 truncate" style={{ color: 'var(--foreground)' }}>
                            {memory.encryptedTitle}
                          </p>
                          <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                            <span className="flex items-center gap-1">
                              <Clock size={11} /> {year}
                            </span>
                            {locationLabel && (
                              <span className="flex items-center gap-1">
                                <MapPin size={11} /> {locationLabel}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {/* Status badge */}
                          <span
                            className="text-xs px-2 py-0.5 rounded-full"
                            style={{
                              background: memory.status === 'READY' ? 'rgba(76,175,114,0.1)' : 'rgba(201,168,76,0.1)',
                              color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)',
                            }}
                          >
                            {memory.status === 'READY' ? 'Ready' : memory.status === 'PROCESSING' ? 'Processing' : memory.status}
                          </span>
                          {memory.hasAudio && (
                            <Mic size={13} style={{ color: 'var(--text-muted)' }} />
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Load more */}
          {hasNextPage && (
            <div className="mt-8 text-center">
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={loading}
                className="px-6 py-2.5 rounded-xl text-sm border transition-colors"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
              >
                {loading ? 'Loading...' : 'Load older memories'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
