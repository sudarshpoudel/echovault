'use client';

/**
 * Signup page — dev mode
 * Creates a real vault via the API, stores session in localStorage,
 * redirects to dashboard.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { setDevSession, setDevVaultId, apiPost } from '@/lib/devSession';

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
      // In dev mode: encrypted fields = plaintext (encryption layer comes later)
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
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--background)' }}>
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-10">
          <div className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            EV
          </div>
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>Create your vault</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Free forever. No credit card.</p>
        </div>

        {/* Dev mode banner */}
        <div className="mb-4 px-4 py-2 rounded-xl text-xs text-center" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)', border: '1px solid rgba(201,168,76,0.2)' }}>
          🔧 Dev mode — creating a real vault in your local database
        </div>

        {/* Card */}
        <form onSubmit={handleSignup}>
          <div className="p-8 rounded-3xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="flex flex-col gap-4 mb-6">
              <input
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
                className="w-full bg-transparent text-sm border rounded-xl px-4 py-3 outline-none"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
              />
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="w-full bg-transparent text-sm border rounded-xl px-4 py-3 outline-none"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
              />
            </div>

            {error && (
              <p className="text-xs mb-4 text-center" style={{ color: '#e85030' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl text-sm font-semibold mb-4 transition-all"
              style={{
                background: loading ? 'var(--border-warm)' : 'var(--accent-gold)',
                color: '#0d0d0d',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? 'Creating your vault...' : 'Create Free Vault'}
            </button>

            <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
              By signing up, you agree that your memories are yours — we never read them.
            </p>
          </div>
        </form>

        <p className="text-center text-sm mt-6" style={{ color: 'var(--text-muted)' }}>
          Already have a vault?{' '}
          <Link href="/login" style={{ color: 'var(--accent-gold)' }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
