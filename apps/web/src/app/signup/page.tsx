'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { setDevSession, setDevVaultId, apiPost } from '@/lib/devSession';

function WaveformIcon() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
      <div style={{ width: 3, height: 10, background: '#0d0d0d', borderRadius: 2 }} />
      <div style={{ width: 3, height: 18, background: '#0d0d0d', borderRadius: 2 }} />
      <div style={{ width: 3, height: 10, background: '#0d0d0d', borderRadius: 2 }} />
    </div>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Please enter your name and email.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await apiPost<{ success: boolean; data: { vaultId: string } }>(
        '/api/v1/vaults',
        {
          encryptedName: `${name.trim()}'s Vault`,
          encryptedOwnerDisplayName: name.trim(),
        }
      );

      setDevSession({ name: name.trim(), email: email.trim(), signedInAt: new Date().toISOString() });
      setDevVaultId(result.data.vaultId);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Is the API running?');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--background)' }}>

      {/* Left — form */}
      <div className="flex-1 flex flex-col justify-center px-8 py-12 max-w-lg mx-auto w-full">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 mb-14 w-fit">
          <div style={{ width: 34, height: 34, background: 'var(--accent-gold)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <WaveformIcon />
          </div>
          <div>
            <p style={{ color: 'var(--foreground)', fontWeight: 700, fontSize: 15, letterSpacing: '-0.02em', lineHeight: 1.1 }}>EchoVault</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 10, letterSpacing: '0.08em' }}>MEMORY VAULT</p>
          </div>
        </Link>

        <h1 className="mb-2" style={{ color: 'var(--foreground)', fontSize: 28, fontWeight: 700, fontFamily: 'Georgia, serif', letterSpacing: '-0.02em' }}>
          Create your vault
        </h1>
        <p className="mb-10 text-sm" style={{ color: 'var(--text-muted)' }}>
          Local development preview. Do not add sensitive or irreplaceable memories yet.
        </p>

        <form onSubmit={handleSignup} className="flex flex-col gap-4">
          <div>
            <label htmlFor="your-name" className="block text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>Your name</label>
            <input id="your-name"
              type="text"
              placeholder="e.g. Darsan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
              className="w-full text-sm border rounded-xl px-4 py-3 outline-none transition-colors focus:border-[var(--accent-gold)]"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
            />
          </div>
          <div>
            <label htmlFor="email-address" className="block text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>Email address</label>
            <input id="email-address"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              className="w-full text-sm border rounded-xl px-4 py-3 outline-none transition-colors focus:border-[var(--accent-gold)]"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
            />
          </div>

          {error && (
            <p className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl text-sm font-semibold mt-2 transition-all hover:opacity-90"
            style={{
              background: 'var(--accent-gold)',
              color: '#0d0d0d',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Creating your vault…' : 'Create Free Vault'}
          </button>
        </form>

        <p className="text-xs text-center mt-6" style={{ color: 'var(--text-muted)' }}>
          Already have a vault?{' '}
          <Link href="/login" style={{ color: 'var(--accent-gold)' }}>Sign in</Link>
        </p>

        <p className="text-xs text-center mt-8 leading-relaxed" style={{ color: 'var(--border-warm)' }}>
          Client-side encryption and production authentication are still in development. Values entered here may be readable by the local API and database.
        </p>
      </div>

      {/* Right — quote panel (desktop only) */}
      <div
        className="hidden lg:flex flex-col justify-end p-16 flex-1"
        style={{ background: 'var(--surface)', borderLeft: '1px solid var(--border)' }}
      >
        <blockquote className="mb-6" style={{ fontSize: 22, fontFamily: 'Georgia, serif', color: 'var(--foreground)', lineHeight: 1.6, maxWidth: 400 }}>
          &ldquo;I wish I had recorded my father&apos;s stories before he passed. His voice, his laugh — gone.&rdquo;
        </blockquote>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>The reason EchoVault exists.</p>
      </div>

    </div>
  );
}
