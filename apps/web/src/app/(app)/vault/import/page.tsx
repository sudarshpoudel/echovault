/**
 * T25 — Bulk Import
 * Upload multiple audio/video/photo files at once and create memories for each.
 */
'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Upload, CheckCircle2, AlertCircle, ChevronLeft, X, Loader2 } from 'lucide-react';
import { apiPost, getDevVaultId } from '@/lib/devSession';

interface FileEntry {
  file: File;
  title: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
  memoryId?: string;
}

interface CreateMemoryResponse {
  success: boolean;
  data: { memoryId: string };
}

function guessTitle(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, '') // remove extension
    .replace(/[-_]/g, ' ') // dashes/underscores to spaces
    .replace(/\b\w/g, (c) => c.toUpperCase()); // title case
}

export default function BulkImportPage() {
  const router = useRouter();
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState(false);

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => f.file.name));
      const newEntries: FileEntry[] = picked
        .filter((f) => !existing.has(f.name))
        .map((f) => ({ file: f, title: guessTitle(f.name), status: 'pending' }));
      return [...prev, ...newEntries].slice(0, 50); // max 50
    });
    e.target.value = '';
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateTitle(idx: number, title: string) {
    setFiles((prev) => prev.map((f, i) => i === idx ? { ...f, title } : f));
  }

  const handleImport = useCallback(async () => {
    const vaultId = getDevVaultId();
    if (!vaultId || files.length === 0) return;

    setImporting(true);

    for (let i = 0; i < files.length; i++) {
      const entry = files[i];
      if (entry.status !== 'pending') continue;

      setFiles((prev) => prev.map((f, j) => j === i ? { ...f, status: 'uploading' } : f));

      try {
        // Create memory
        const res = await apiPost<CreateMemoryResponse>('/api/v1/memories', {
          vaultId,
          encryptedTitle: entry.title || guessTitle(entry.file.name),
          memorizedAt: new Date().toISOString(),
          isMinorTagged: false,
        });

        const memoryId = res.data.memoryId;

        // Determine media type
        const mt = entry.file.type.startsWith('image/') ? 'PHOTO'
          : entry.file.type.startsWith('video/') ? 'VIDEO'
          : 'AUDIO';

        // Upload file
        const fd = new FormData();
        fd.append('file', entry.file);
        fd.append('memoryId', memoryId);
        fd.append('vaultId', vaultId);
        fd.append('mediaType', mt);
        await fetch('http://localhost:3000/api/v1/media/upload', { method: 'POST', body: fd });

        setFiles((prev) => prev.map((f, j) => j === i ? { ...f, status: 'done', memoryId } : f));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        setFiles((prev) => prev.map((f, j) => j === i ? { ...f, status: 'error', error: msg } : f));
      }
    }

    setImporting(false);
    setDone(true);
  }, [files]);

  const pending = files.filter((f) => f.status === 'pending').length;
  const succeeded = files.filter((f) => f.status === 'done').length;
  const failed = files.filter((f) => f.status === 'error').length;

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <Link href="/vault" className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
        <ChevronLeft size={16} /> Back to Vault
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          Bulk Import
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Upload multiple recordings, photos, or videos at once. Each file becomes its own memory.
        </p>
      </div>

      {/* Drop zone */}
      {!done && (
        <label
          className="flex flex-col items-center justify-center gap-3 p-10 rounded-3xl border-2 border-dashed cursor-pointer transition-colors mb-6"
          style={{
            borderColor: files.length > 0 ? 'var(--accent-gold)' : 'var(--border-warm)',
            background: 'var(--surface)',
            color: 'var(--text-muted)',
          }}
        >
          <Upload size={28} style={{ opacity: 0.6 }} />
          <div className="text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {files.length > 0 ? `${files.length} file${files.length > 1 ? 's' : ''} selected — click to add more` : 'Drop files or click to browse'}
            </p>
            <p className="text-xs mt-1">Audio, video, photos · Max 50 files</p>
          </div>
          <input
            type="file"
            accept="audio/*,video/*,image/*"
            multiple
            className="hidden"
            onChange={handleFilePick}
          />
        </label>
      )}

      {/* File list */}
      {files.length > 0 && (
        <div className="mb-6 flex flex-col gap-2">
          {files.map((entry, idx) => (
            <div
              key={`${entry.file.name}-${idx}`}
              className="flex items-center gap-3 p-3 rounded-xl border"
              style={{
                borderColor: entry.status === 'done' ? 'rgba(76,175,114,0.25)' : entry.status === 'error' ? 'rgba(232,80,48,0.25)' : 'var(--border)',
                background: 'var(--surface)',
              }}
            >
              {/* Status icon */}
              <div className="flex-shrink-0">
                {entry.status === 'pending' && <div className="w-5 h-5 rounded-full border-2" style={{ borderColor: 'var(--border)' }} />}
                {entry.status === 'uploading' && <Loader2 size={18} className="animate-spin" style={{ color: 'var(--accent-gold)' }} />}
                {entry.status === 'done' && <CheckCircle2 size={18} style={{ color: '#4caf72' }} />}
                {entry.status === 'error' && <AlertCircle size={18} style={{ color: '#e85030' }} />}
              </div>

              {/* Title input */}
              <input
                type="text"
                value={entry.title}
                onChange={(e) => updateTitle(idx, e.target.value)}
                disabled={entry.status !== 'pending'}
                className="flex-1 text-sm bg-transparent outline-none"
                style={{ color: 'var(--foreground)' }}
              />

              {/* File size */}
              <span className="text-xs flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                {(entry.file.size / 1024 / 1024).toFixed(1)} MB
              </span>

              {/* Remove or link */}
              {entry.status === 'pending' && (
                <button onClick={() => removeFile(idx)} className="flex-shrink-0">
                  <X size={14} style={{ color: 'var(--text-muted)' }} />
                </button>
              )}
              {entry.status === 'done' && entry.memoryId && (
                <Link href={`/vault/memory/${entry.memoryId}`} className="text-xs flex-shrink-0" style={{ color: 'var(--accent-gold)' }}>
                  View →
                </Link>
              )}
              {entry.status === 'error' && (
                <span className="text-xs flex-shrink-0" style={{ color: '#e85030' }}>{entry.error}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Import button */}
      {!done && files.length > 0 && (
        <button
          onClick={handleImport}
          disabled={importing || pending === 0}
          className="w-full py-3.5 rounded-xl text-sm font-semibold transition-all"
          style={{
            background: importing ? 'var(--border-warm)' : 'var(--accent-gold)',
            color: '#0d0d0d',
            opacity: pending === 0 && !importing ? 0.5 : 1,
            cursor: importing ? 'wait' : 'pointer',
          }}
        >
          {importing
            ? `Importing… (${succeeded + failed}/${files.length})`
            : `Import ${pending} file${pending !== 1 ? 's' : ''}`}
        </button>
      )}

      {/* Done summary */}
      {done && (
        <div className="text-center py-10">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>Import Complete</h2>
          <p className="text-sm mb-1" style={{ color: '#4caf72' }}>{succeeded} memor{succeeded !== 1 ? 'ies' : 'y'} created</p>
          {failed > 0 && <p className="text-sm" style={{ color: '#e85030' }}>{failed} failed</p>}
          <div className="flex gap-3 justify-center mt-6">
            <button onClick={() => { setFiles([]); setDone(false); }}
              className="px-5 py-2.5 rounded-xl text-sm border"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              Import More
            </button>
            <Link href="/vault/timeline"
              className="px-5 py-2.5 rounded-xl text-sm font-medium"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
              View Timeline
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
