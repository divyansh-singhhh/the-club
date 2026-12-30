'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle } from 'lucide-react';

export default function MessageMemberButton({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'dm', other_user_id: memberId }),
      });
      const data = (await res.json()) as { id?: string };
      if (res.ok && data.id) {
        router.push(`/messages/${data.id}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => void handleClick()}
      className="retro-btn px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
    >
      <MessageCircle className="w-3.5 h-3.5" />
      {loading ? 'opening chat…' : 'send message'}
    </button>
  );
}
