'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export type ClubEvent = {
  id: string;
  title: string;
  event_date: string; // YYYY-MM-DD
  note?: string | null;
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function DeskCalendar({ initialEvents = [] }: { initialEvents?: ClubEvent[] }) {
  const [events, setEvents] = useState<ClubEvent[]>(initialEvents);
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthLabel = viewDate.toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

  const { leadingBlanks, totalDays } = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return { leadingBlanks: firstDay, totalDays: daysInMonth };
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, ClubEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date) ?? [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [events]);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];

  const shiftMonth = (delta: number) => {
    setViewDate(new Date(year, month + delta, 1));
  };

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setSaving(true);
    setError('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError('You need to be signed in to add a plan.');
        return;
      }

      const { data, error: insertError } = await supabase
        .from('club_events')
        .insert({
          title: title.trim(),
          event_date: selectedDate,
          note: note.trim() || null,
          created_by: user.id,
        })
        .select('id, title, event_date, note')
        .single();

      if (insertError) {
        setError(insertError.message);
        return;
      }

      if (data) {
        setEvents((prev) => [...prev, data]);
        setTitle('');
        setNote('');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card-graph tape-corners p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-dashed border-[#8c7355]/70 pb-2">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          className="btn-vintage rounded px-2 py-0.5 font-mono text-xs font-bold"
        >
          ←
        </button>
        <h3
          className="text-xl font-bold text-[#5c1922]"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          {monthLabel}
        </h3>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          className="btn-vintage rounded px-2 py-0.5 font-mono text-xs font-bold"
        >
          →
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] font-bold uppercase text-[#6b5847]">
        {DAYS.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 font-mono text-xs">
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div key={`blank-${i}`} className="h-9" />
        ))}

        {Array.from({ length: totalDays }).map((_, i) => {
          const day = i + 1;
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const hasEvents = eventsByDate.has(key);
          const isSelected = selectedDate === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedDate(key)}
              className={`relative flex h-9 items-center justify-center rounded border transition ${
                isSelected
                  ? 'border-[#5c1922] bg-[#5c1922] font-bold text-[#f8f1df]'
                  : 'border-[#8c7355]/40 bg-[#fffdf7]/80 text-[#2c2119] hover:border-[#5c1922]'
              }`}
            >
              <span>{day}</span>
              {hasEvents && (
                <span
                  className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${
                    isSelected ? 'bg-[#f3d299]' : 'bg-[#5c1922]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded border border-dashed border-[#8c7355]/60 bg-[#faf3e3]/90 p-3 text-xs space-y-2.5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6b5847]">
          plans for {selectedDate}
        </p>

        {selectedEvents.length === 0 ? (
          <p className="text-[#6b5847]" style={{ fontFamily: 'var(--font-serif)' }}>
            Nothing pinned on this day yet.
          </p>
        ) : (
          <ul className="space-y-1">
            {selectedEvents.map((ev) => (
              <li key={ev.id} className="text-[#2c2119]">
                <span className="font-bold">{ev.title}</span>
                {ev.note ? <span className="text-[#6b5847]"> — {ev.note}</span> : null}
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleAddEvent} className="space-y-2 pt-1 border-t border-dashed border-[#8c7355]/40">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Pin a plan (e.g. Movie night)"
            className="w-full rounded border border-[#8c7355] bg-white px-2.5 py-1 text-xs text-[#2c2119] placeholder:text-[#8c7b6a] focus:border-[#5c1922] focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note / time..."
              className="flex-1 rounded border border-[#8c7355] bg-white px-2.5 py-1 text-xs text-[#2c2119] placeholder:text-[#8c7b6a] focus:border-[#5c1922] focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="btn-vintage rounded px-3 py-1 font-mono text-[11px] font-bold disabled:opacity-60"
            >
              {saving ? '...' : '+ Pin'}
            </button>
          </div>
          {error ? <p className="font-mono text-[10px] text-[#5c1922]">{error}</p> : null}
        </form>
      </div>
    </section>
  );
}
