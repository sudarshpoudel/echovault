'use client';

/**
 * Login page — dev mode
 * Checks localStorage for existing vault, redirects to dashboard.
 * If no vault exists, prompts to sign up.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { setDevSession, setDevVaultId, getDevVaultId, apiGet } from '@/lib/devSession';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) { setError('Please enter your email.'); return; }

    setLoading(true);
    setError('');

    try {
      // Dev mode: verify API is reachable
      await apiGet('/health');

      // If a vault already exists in this browser, use it
      const existingVault = getDevVaultId();
      if (existingVault) {
        setDevSession({ name: 'Dev User', email: email.trim(), signedInAt: new Date().toISOString() });
        router.push('/dashboard');
        return;
      }

      setError('No vault found in this browser. Please sign up first.');
    } catch {
      setError('Cannot reach the API. Make sure the API is running on port 3000.');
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
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>Welcome back</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Sign in to your EchoVault</p>
        </div>

        {/* Dev mode banner */}
        <div className="mb-4 px-4 py-2 rounded-xl text-xs text-center" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)', border: '1px solid rgba(201,168,76,0.2)' }}>
          🔧 Dev mode — no password required
        </div>

        <form onSubmit={handleLogin}>
          <div className="p-8 rounded-3xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <input
              type="email"
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              className="w-full bg-transparent text-sm border rounded-xl px-4 py-3 outline-none mb-4"
              style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
            />

            {error && (
              <p className="text-xs mb-4 text-center" style={{ color: '#e85030' }}>{error}</p>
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
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
              Dev mode — your vault lives in the local database
            </p>
          </div>
        </form>

        <p className="text-center text-sm mt-6" style={{ color: 'var(--text-muted)' }}>
          No account?{' '}
          <Link href="/signup" style={{ color: 'var(--accent-gold)' }}>Create your vault</Link>
        </p>
      </div>
    </div>
  );
}
