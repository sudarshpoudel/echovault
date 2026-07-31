'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, UserPlus, Crown, Eye, Shield } from 'lucide-react';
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

export default function FamilyPage() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<{ success: boolean; data: Member[] }>(`/api/v1/family/${vaultId}/members`)
      .then((r) => { setMembers(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [router]);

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
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium opacity-50 cursor-not-allowed"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
          disabled
          title="Inviting members coming in V1"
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
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Invite family members to share memories together.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {members.map((m) => {
            const role = ROLE_LABELS[m.role] ?? ROLE_LABELS['MEMBER'];
            const RoleIcon = role.icon;
            return (
              <div key={m.userId} className="flex items-center gap-4 p-5 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold" style={{ background: 'rgba(201,168,76,0.12)', color: 'var(--accent-gold)' }}>
                  {m.encryptedDisplayName?.charAt(0)?.toUpperCase() ?? '?'}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{m.encryptedDisplayName}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Member since {new Date(m.joinedAt).getFullYear()}
                    {m.isDeceased && <span className="ml-2 px-1.5 py-0.5 rounded text-xs" style={{ background: 'rgba(232,80,48,0.1)', color: '#e85030' }}>In memoriam</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full" style={{ background: 'rgba(201,168,76,0.08)', color: role.color }}>
                  <RoleIcon size={11} />
                  {role.label}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 p-5 rounded-2xl border text-sm leading-relaxed" style={{ background: 'rgba(201,168,76,0.03)', borderColor: 'var(--border)' }}>
        <p className="font-medium mb-1" style={{ color: 'var(--accent-gold)' }}>Coming in V1</p>
        <p style={{ color: 'var(--text-muted)' }}>
          Invite up to 10 family members. Each person sees the same vault. You decide who can record, who can view, and who guards the vault when you're gone.
        </p>
      </div>
    </div>
  );
}
