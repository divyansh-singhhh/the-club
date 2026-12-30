'use client';

import { useState } from 'react';
import { Check, Copy, Trash2 } from 'lucide-react';
import { revokeInviteAction } from '@/app/actions';

export interface InviteRow {
  id: string;
  code: string;
  expires_at: string | null;
  used_at: string | null;
  created_at: string;
}

export default function AdminConsole({ invites }: { invites: InviteRow[] }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyInviteLink = async (inv: InviteRow) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = origin ? `${origin}/join/${inv.code}` : inv.code;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(inv.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === inv.id ? null : cur)), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  if (invites.length === 0) {
    return <p className="club-muted">No invites generated yet.</p>;
  }

  return (
    <div className="space-y-2">
      {invites.map((inv) => {
        const expired = inv.expires_at ? new Date(inv.expires_at) < new Date() : false;
        const active = !inv.used_at && !expired;
        return (
          <div
            key={inv.id}
            className="border border-[#26201a] rounded bg-[#fbf8f1] p-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <code className="font-mono text-xs select-all font-bold">{inv.code}</code>
              <p className="text-[10px] club-muted">
                {inv.used_at
                  ? 'used'
                  : expired
                  ? 'expired'
                  : inv.expires_at
                  ? `expires ${new Date(inv.expires_at).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                    })}`
                  : 'active'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {active && (
                <>
                  <button
                    type="button"
                    onClick={() => void copyInviteLink(inv)}
                    className="retro-btn text-[11px] px-2 py-1 inline-flex items-center gap-1"
                  >
                    {copiedId === inv.id ? (
                      <>
                        <Check className="w-3 h-3" /> copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> copy link
                      </>
                    )}
                  </button>
                  <form action={revokeInviteAction}>
                    <input type="hidden" name="invite_id" value={inv.id} />
                    <button
                      type="submit"
                      title="Revoke invite"
                      aria-label="Revoke invite"
                      className="retro-btn text-[11px] p-1"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </form>
                </>
              )}
              {!active && (
                <span className="text-[11px] club-muted px-1.5">
                  {inv.used_at ? 'used' : 'expired'}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
