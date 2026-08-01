/**
 * Memory Timeline — chronological view with search, bulk select, bulk delete.
 * Groups memories by decade. Client-side search filters on title.
 */
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Clock, MapPin, Plus, AlertCircle, Search, X, Trash2, CheckSquare, Square } from 'lucide-react';
import Link from 'next/link';
import { apiGet, apiDelete, getDevVaultId } from '@/lib/devSession';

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

function groupByDecade(memories: Memory[]): DecadeGroup[] {
  const map = new Map<number, Memory[]>();
  for (const m of memories) {
    const year = new Date(m.memorizedAt).getFullYear();
    const decadeStart = Math.floor(year / 10) * 10;
    if (!map.has(decadeStart)) map.set(decadeStart, []);
    map.get(decadeStart)!.push(m);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => b - a)
    .map(([decadeStart, mems]) => ({
      decade: `${decadeStart}s`,
      decadeStart,
      memories: mems.sort((a, b) => new Date(b.memorizedAt).getTime() - new Date(a.memorizedAt).getTime()),
    }));
}

/** Flat list filtered by search query (title match, case-insensitive) */
function filterMemories(memories: Memory[], query: string): Memory[] {
  if (!query.trim()) return memories;
  const q = query.toLowerCase();
  return memories.filter((m) => m.encryptedTitle.toLowerCase().includes(q));
}

export default function TimelinePage() {
  const router = useRouter();

  // All memories loaded from API (all pages accumulated)
  const [allMemories, setAllMemories] = useState<Memory[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState('');

  // Bulk select mode
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [bulkError, setBulkError] = useState('');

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
          setAllMemories(res.data.items);
        } else {
          setAllMemories((prev) => [...prev, ...res.data.items]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load timeline');
      } finally {
        setLoading(false);
      }
    }

    load(page);
  }, [router, page]);

  // Derived: filtered memories and grouped display
  const filtered = filterMemories(allMemories, searchQuery);
  const groups = groupByDecade(filtered);

  // Select / deselect helpers
  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(filtered.map((m) => m.id)));
  }

  // useCallback so it can be a stable dependency of handleBulkDelete rather than
  // being silently omitted from the dependency array.
  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelected(new Set());
    setShowBulkConfirm(false);
    setBulkError('');
  }, []);

  const handleBulkDelete = useCallback(async () => {
    setBulkDeleting(true);
    setBulkError('');
    const ids = Array.from(selected);
    const failed: string[] = [];

    // Delete sequentially to avoid hammering the API
    let firstError = '';
    for (const id of ids) {
      try {
        await apiDelete(`/api/v1/memories/${id}`);
      } catch (err) {
        failed.push(id);
        // Keep the server's reason. Swallowing it here is why a blocked delete
        // looked like nothing happening at all.
        if (!firstError) firstError = err instanceof Error ? err.message : '';
      }
    }

    if (failed.length > 0) {
      setBulkError(
        `${failed.length} of ${ids.length} memories could not be deleted.` +
          (firstError ? ` ${firstError}` : '')
      );
      // Remove the ones that succeeded
      const failedSet = new Set(failed);
      setAllMemories((prev) => prev.filter((m) => failedSet.has(m.id) || !selected.has(m.id)));
      setTotal((prev) => prev - (ids.length - failed.length));
    } else {
      // All deleted
      const deletedIds = new Set(ids);
      setAllMemories((prev) => prev.filter((m) => !deletedIds.has(m.id)));
      setTotal((prev) => prev - ids.length);
    }

    setBulkDeleting(false);
    setShowBulkConfirm(false);
    exitSelectMode();
  }, [selected, exitSelectMode]);

  return (
    <div className="p-6 md:p-10 max-w-3xl">

      {/* Header row */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>Family Timeline</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {loading && !allMemories.length
              ? 'Loading your memories…'
              : searchQuery
              ? `${filtered.length} of ${total} matched`
              : `${total} memor${total === 1 ? 'y' : 'ies'} preserved`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!selectMode ? (
            <>
              <button
                onClick={() => setSelectMode(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs border transition-colors"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--surface)' }}
                title="Select memories"
                aria-label="Select memories for bulk actions"
              >
                <CheckSquare size={13} /> Select
              </button>
              <Link
                href="/record"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium"
                style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
              >
                <Plus size={15} /> Add Memory
              </Link>
            </>
          ) : (
            <>
              <button
                onClick={selectAll}
                className="px-3 py-2 rounded-xl text-xs border transition-colors"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--surface)' }}
              >
                All
              </button>
              <button
                onClick={exitSelectMode}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs border transition-colors"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--surface)' }}
              >
                <X size={12} /> Cancel
              </button>
              {selected.size > 0 && (
                <button
                  onClick={() => setShowBulkConfirm(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors"
                  style={{ background: 'rgba(232,80,48,0.1)', color: '#e85030', border: '1px solid rgba(232,80,48,0.3)' }}
                >
                  <Trash2 size={12} /> Delete {selected.size}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Search bar */}
      <div className="relative mb-6">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)', pointerEvents: 'none' }} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search memories by title…"
          className="w-full text-sm pl-10 pr-10 py-3 rounded-2xl outline-none border"
          style={{ background: 'var(--surface)', borderColor: searchQuery ? 'var(--accent-gold)' : 'var(--border)', color: 'var(--foreground)' }}
          aria-label="Search memories"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Select mode info bar */}
      {selectMode && (
        <div className="mb-4 px-4 py-2.5 rounded-xl flex items-center gap-2 text-xs" style={{ background: 'rgba(201,168,76,0.08)', border: '1px solid rgba(201,168,76,0.2)', color: 'var(--accent-gold)' }}>
          <CheckSquare size={13} />
          {selected.size === 0
            ? 'Tap memories to select them'
            : `${selected.size} selected`}
        </div>
      )}

      {/* Bulk delete error */}
      {bulkError && (
        <div className="mb-4 px-4 py-3 rounded-xl flex items-start gap-3 text-xs" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{bulkError}</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl flex items-start gap-3 text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && allMemories.length === 0 && (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 rounded-2xl animate-pulse" style={{ background: 'var(--surface)' }} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && allMemories.length === 0 && !error && (
        <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="text-4xl mb-4">📅</div>
          <p className="text-base font-medium mb-2" style={{ color: 'var(--foreground)' }}>No memories yet</p>
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>Your timeline will grow with each story you record.</p>
          <Link href="/record" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium" style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            <Plus size={16} /> Record First Memory
          </Link>
        </div>
      )}

      {/* No search results */}
      {!loading && allMemories.length > 0 && filtered.length === 0 && searchQuery && (
        <div className="text-center py-16 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <Search size={28} style={{ color: 'var(--border-warm)', margin: '0 auto 12px' }} />
          <p className="text-sm font-medium mb-1" style={{ color: 'var(--foreground)' }}>No matches for &ldquo;{searchQuery}&rdquo;</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Try a different title or clear the search.</p>
        </div>
      )}

      {/* Timeline */}
      {groups.length > 0 && (
        <div className="relative">
          {/* Vertical line — only shown when not in select mode for cleaner UI */}
          {!selectMode && <div className="absolute left-[27px] top-4 bottom-4 w-0.5 timeline-line" />}

          <div className="flex flex-col gap-12">
            {groups.map(({ decade, decadeStart, memories: decadeMemories }) => (
              <div key={decadeStart}>
                {/* Decade header */}
                <div className="flex items-center gap-4 mb-6">
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center text-sm font-bold z-10 border-2 flex-shrink-0"
                    style={{ background: 'var(--background)', borderColor: 'var(--accent-gold)', color: 'var(--accent-gold)' }}
                  >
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
                    const isSelected = selected.has(memory.id);

                    return (
                      <div
                        key={memory.id}
                        className={`memory-glow rounded-2xl border transition-all${isSelected ? ' ring-2 ring-offset-0' : ''}`}
                        style={{
                          background: isSelected ? 'rgba(201,168,76,0.06)' : 'var(--surface)',
                          borderColor: isSelected ? 'var(--accent-gold)' : 'var(--border)',
                          // @ts-expect-error — CSS variable ring color
                          '--tw-ring-color': 'var(--accent-gold)',
                        }}
                      >
                        {selectMode ? (
                          // Select mode — whole row is a checkbox
                          <button
                            className="w-full p-5 flex items-start gap-4 text-left"
                            onClick={() => toggleSelect(memory.id)}
                            aria-pressed={isSelected}
                            aria-label={`${isSelected ? 'Deselect' : 'Select'} memory: ${memory.encryptedTitle}`}
                          >
                            <div className="flex-shrink-0 mt-0.5" style={{ color: isSelected ? 'var(--accent-gold)' : 'var(--text-muted)' }}>
                              {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium mb-1.5 truncate" style={{ color: 'var(--foreground)' }}>
                                {memory.encryptedTitle}
                              </p>
                              <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                                <span className="flex items-center gap-1"><Clock size={11} /> {year}</span>
                                {locationLabel && <span className="flex items-center gap-1"><MapPin size={11} /> {locationLabel}</span>}
                              </div>
                            </div>
                          </button>
                        ) : (
                          // Normal mode — link to detail
                          <Link
                            href={`/vault/memory/${memory.id}`}
                            className="p-5 flex items-start gap-4 block"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium mb-1.5 truncate" style={{ color: 'var(--foreground)' }}>
                                {memory.encryptedTitle}
                              </p>
                              <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                                <span className="flex items-center gap-1"><Clock size={11} /> {year}</span>
                                {locationLabel && <span className="flex items-center gap-1"><MapPin size={11} /> {locationLabel}</span>}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span
                                className="text-xs px-2 py-0.5 rounded-full"
                                style={{
                                  background: memory.status === 'READY' ? 'rgba(76,175,114,0.1)' : 'rgba(201,168,76,0.1)',
                                  color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)',
                                }}
                              >
                                {memory.status === 'READY' ? 'Ready' : memory.status === 'PROCESSING' ? 'Processing' : memory.status}
                              </span>
                              {memory.hasAudio && <Mic size={13} style={{ color: 'var(--text-muted)' }} />}
                            </div>
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Load more */}
          {hasNextPage && !searchQuery && (
            <div className="mt-8 text-center">
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={loading}
                className="px-6 py-2.5 rounded-xl text-sm border transition-colors"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
              >
                {loading ? 'Loading…' : 'Load older memories'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Bulk Delete Confirm Modal ─────────────────────── */}
      {showBulkConfirm && (
        <div
          role="presentation"
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => { if (e.target === e.currentTarget && !bulkDeleting) setShowBulkConfirm(false); }}
        >
          <div className="modal-card w-full max-w-sm rounded-3xl border p-6" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-warm)' }}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(232,80,48,0.12)' }}>
              <Trash2 size={22} style={{ color: '#e85030' }} />
            </div>
            <h2 className="text-lg font-bold text-center mb-2" style={{ color: 'var(--foreground)' }}>
              Delete {selected.size} {selected.size === 1 ? 'Memory' : 'Memories'}?
            </h2>
            <p className="text-sm text-center mb-5" style={{ color: 'var(--text-muted)' }}>
              The selected memories and their stored audio, text, and photos are deleted. Backups and derived AI data are not yet covered — see ADR-0004. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowBulkConfirm(false)}
                disabled={bulkDeleting}
                className="flex-1 py-3 rounded-xl text-sm border"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={bulkDeleting}
                className="flex-1 py-3 rounded-xl text-sm font-semibold"
                style={{ background: bulkDeleting ? 'var(--border-warm)' : '#e85030', color: '#fff', opacity: bulkDeleting ? 0.7 : 1 }}
              >
                {bulkDeleting ? 'Deleting…' : `Delete ${selected.size}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
