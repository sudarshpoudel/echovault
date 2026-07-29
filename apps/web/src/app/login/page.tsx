/**
 * Login page — OIDC redirect to Keycloak.
 * No credentials ever touch this server directly.
 */
import Link from 'next/link';

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--background)' }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4" style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            EV
          </div>
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>Welcome back</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Sign in to your EchoVault</p>
        </div>

        {/* Sign-in card */}
        <div className="p-8 rounded-3xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <button
            className="w-full py-3.5 rounded-xl text-sm font-semibold mb-4 transition-all hover:scale-105"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            Sign In Securely
          </button>

          <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
            Protected by Keycloak OIDC · TLS 1.3 · Zero-knowledge encryption
          </p>
        </div>

        <p className="text-center text-sm mt-6" style={{ color: 'var(--text-muted)' }}>
          No account?{' '}
          <Link href="/signup" style={{ color: 'var(--accent-gold)' }}>Create your vault</Link>
        </p>

        <p className="text-center text-xs mt-8 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          We cannot read your memories. Your vault is encrypted with keys only you hold.
        </p>
      </div>
    </div>
  );
}
