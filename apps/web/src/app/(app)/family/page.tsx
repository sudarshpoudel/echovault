'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, UserPlus, Crown, Eye, Shield, X, Mail, CheckCircle, AlertCircle } from 'lucide-react';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Member {
  userId: string;
  role: string;
  isDeceased: boolean;
  encryptedDisplayName: string;
  joinedAt: string;
}

const ROLE_LABELS: Record<string, { label: string; icon: typeof Crown; color: string }> = {
  OWNER:    { label: 'Owner',    icon: Crown,  color: 'var(--accent-gold)' },
  GUARDIAN: { label: 'Guardian', icon: Shield, color: '#7eb8f7' },
  MEMBER:   { label: 'Member',   icon: Users,  color: 'var(--text-muted)' },
  VIEWER:   { label: 'Viewer',   icon: Eye,    color: 'var(--text-muted)' },
};

const ROLE_OPTIONS = [
  { value: 'MEMBER', label: 'Member', desc: 'Can record and view memories' },
  { value: 'VIEWER', label: 'Viewer', desc: 'Can only view memories' },
  { value: 'GUARDIAN', label: 'Guardian', desc: 'Can manage the vault when you\'re gone' },
];

export default function FamilyPage() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [inviteState, setInviteState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [inviteError, setInviteError] = useState('');

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<{ success: boolean; data: Member[] }>(`/api/v1/family/${vaultId}/members`)
      .then((r) => { setMembers(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [router]);

  function openInvite() {
    setInviteState('idle');
    setInviteEmail('');
    setInviteName('');
    setInviteRole('MEMBER');
    setInviteError('');
    setShowInvite(true);
  }

  async function handleInvite() {
    if (!inviteEmail.includes('@')) {
      setInviteError('Please enter a valid email address.');
      return;
    }
    setInviteState('sending');
    setInviteError('');
    // In dev mode: simulate sending invite (no real email)
    await new Promise((r) => setTimeout(r, 1200));
    setInviteState('sent');
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Family Members
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Everyone who shares this vault.
          </p>
        </div>
        <button
          onClick={openInvite}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all memory-glow"
          style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
        >
          <UserPlus size={15} />
          Invite Member
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2].map((n) => <div key={n} className="h-20 rounded-2xl animate-pulse" style={{ background: 'var(--surface)' }} />)}
        </div>
      ) : members.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <Users size={32} style={{ color: 'var(--border-warm)', margin: '0 auto 12px' }} />
          <p className="text-sm font-medium mb-1" style={{ color: 'var(--foreground)' }}>Just you for now</p>
          <p className="text-xs mb-5" style={{ color: 'var(--text-muted)' }}>Invite family members to share memories together.</p>
          <button
            onClick={openInvite}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <UserPlus size={14} /> Invite Someone
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {members.map((m) => {
            const role = ROLE_LABELS[m.role] ?? ROLE_LABELS['MEMBER'];
            const RoleIcon = role.icon;
            return (
              <div key={m.userId} className="flex items-center gap-4 p-5 rounded-2xl border"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold"
                  style={{ background: 'rgba(201,168,76,0.12)', color: 'var(--accent-gold)' }}>
                  {m.encryptedDisplayName?.charAt(0)?.toUpperCase() ?? '?'}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{m.encryptedDisplayName}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Member since {new Date(m.joinedAt).getFullYear()}
                    {m.isDeceased && (
                      <span className="ml-2 px-1.5 py-0.5 rounded text-xs"
                        style={{ background: 'rgba(232,80,48,0.1)', color: '#e85030' }}>In memoriam</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full"
                  style={{ background: 'rgba(201,168,76,0.08)', color: role.color }}>
                  <RoleIcon size={11} />
                  {role.label}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Merge Vaults teaser */}
      <div className="mt-8 p-5 rounded-2xl border text-sm leading-relaxed" style={{ background: 'rgba(201,168,76,0.03)', borderColor: 'var(--border)' }}>
        <p className="font-medium mb-1" style={{ color: 'var(--accent-gold)' }}>Coming in V1</p>
        <p style={{ color: 'var(--text-muted)' }}>
          Invite up to 10 family members. Each person sees the same vault. Merge two people&apos;s memories into a combined view — Mom &amp; Dad together, or individually.
        </p>
      </div>

      {/* ── Invite Modal ──────────────────────────────── */}
      {showInvite && (
        <div
          role="presentation"
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => { if (e.target === e.currentTarget && inviteState !== 'sending') setShowInvite(false); }}
        >
          <div
            className="modal-card w-full max-w-md rounded-3xl border p-6"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-warm)' }}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>Invite a Family Member</h2>
              {inviteState !== 'sending' && (
                <button
                  onClick={() => setShowInvite(false)}
                  className="p-1.5 rounded-lg transition-colors"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {inviteState === 'sent' ? (
              // ── Success state ──
              <div className="text-center py-8">
                <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
                  style={{ background: 'rgba(76,175,114,0.12)' }}>
                  <CheckCircle size={28} style={{ color: '#4caf72' }} />
                </div>
                <p className="font-semibold mb-1" style={{ color: 'var(--foreground)' }}>Invite Sent!</p>
                <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>
                  We&apos;d send an invite to <strong style={{ color: 'var(--foreground)' }}>{inviteEmail}</strong>
                </p>
                <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>
                  (Dev mode — no real email. In production, they&apos;ll receive a secure link.)
                </p>
                <button
                  onClick={() => setShowInvite(false)}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium"
                  style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
                >
                  Done
                </button>
              </div>
            ) : (
              // ── Form state ──
              <>
                {inviteError && (
                  <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
                    style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
                    <AlertCircle size={13} />
                    {inviteError}
                  </div>
                )}

                <div className="flex flex-col gap-4 mb-6">
                  {/* Name */}
                  <div>
                    <label htmlFor="their-name" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>Their name</label>
                    <input id="their-name"
                      type="text"
                      placeholder="e.g. Mom, Dad, Grandpa"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="w-full text-sm px-4 py-3 rounded-xl outline-none border"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor="their-email-address" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>Their email address</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                      <input id="their-email-address"
                        type="email"
                        placeholder="family@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleInvite(); }}
                        className="w-full text-sm pl-9 pr-4 py-3 rounded-xl outline-none border"
                        style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
                      />
                    </div>
                  </div>

                  {/* Role */}
                  <div>
                    <label htmlFor="their-role" className="text-xs mb-2 block" style={{ color: 'var(--text-muted)' }}>Their role</label>
                    <div className="flex flex-col gap-2">
                      {ROLE_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          htmlFor={`role-${opt.value}`}
                          className="flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all"
                          style={{
                            borderColor: inviteRole === opt.value ? 'var(--accent-gold)' : 'var(--border)',
                            background: inviteRole === opt.value ? 'rgba(201,168,76,0.05)' : 'var(--surface)',
                          }}
                        >
                          <input id={`role-${opt.value}`}
                            type="radio"
                            name="role"
                            value={opt.value}
                            checked={inviteRole === opt.value}
                            onChange={() => setInviteRole(opt.value)}
                            className="mt-0.5"
                          />
                          <div>
                            <p className="text-sm font-medium" style={{ color: inviteRole === opt.value ? 'var(--accent-gold)' : 'var(--foreground)' }}>
                              {opt.label}
                            </p>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{opt.desc}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowInvite(false)}
                    className="flex-1 py-3 rounded-xl text-sm border transition-colors"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleInvite}
                    disabled={inviteState === 'sending' || !inviteEmail}
                    className="flex-1 py-3 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: inviteState === 'sending' ? 'var(--border-warm)' : 'var(--accent-gold)',
                      color: '#0d0d0d',
                      opacity: !inviteEmail ? 0.55 : 1,
                    }}
                  >
                    {inviteState === 'sending' ? 'Sending…' : 'Send Invite'}
                  </button>
                </div>

                <p className="text-xs text-center mt-3" style={{ color: 'var(--text-muted)' }}>
                  They&apos;ll receive a secure link to join your vault. You can revoke access at any time.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
