'use client';

import { useState } from 'react';
import { Sparkles, RotateCcw, Send, User, Users } from 'lucide-react';
import { sendShout } from '@/app/actions';

type Member = {
  id: string;
  display_name: string | null;
  username: string | null;
};

type Card = {
  num: string;
  name: string;
  upright: string;
  reversed: string;
};

type DrawnCard = Card & {
  position: 'PAST' | 'PRESENT' | 'NEXT';
  isReversed: boolean;
};

const DECK: Card[] = [
  {
    num: '00',
    name: 'THE FOOL',
    upright: 'Zero plan, maximum confidence. Honestly it might actually work out.',
    reversed: 'You are about to do something mildly dumb just for the plot.',
  },
  {
    num: '01',
    name: 'THE MAGICIAN',
    upright: 'You have the tools. Stop stalling and ship the thing already.',
    reversed: 'Suspicious amount of energy spent doing everything except the task.',
  },
  {
    num: '02',
    name: 'THE HIGH PRIESTESS',
    upright: 'Trust the gut feeling. Something is definitely going on behind the curtain.',
    reversed: 'You know the answer, you just do not want to admit it out loud.',
  },
  {
    num: '04',
    name: 'THE EMPEROR',
    upright: 'Locked in. Discipline actually pays off this week.',
    reversed: 'Control-freak energy detected. Let one thing slide.',
  },
  {
    num: '06',
    name: 'THE LOVERS',
    upright: 'Big choice coming up. Pick the option that will not annoy you tomorrow.',
    reversed: 'Mixed signals everywhere. Do not text back at 2 AM.',
  },
  {
    num: '08',
    name: 'STRENGTH',
    upright: 'Quiet menace energy. You are handling chaos better than you think.',
    reversed: 'Running on fumes and caffeine. Go drink water.',
  },
  {
    num: '09',
    name: 'THE HERMIT',
    upright: 'Ghost mode activated. Solitude is fixing your brain right now.',
    reversed: 'You have been in the cave too long. Answer a message.',
  },
  {
    num: '10',
    name: 'WHEEL OF FORTUNE',
    upright: 'Sudden plot twist in your favor. Take the W without overthinking it.',
    reversed: 'Same loop, different day. Break one small habit today.',
  },
  {
    num: '12',
    name: 'THE HANGED MAN',
    upright: 'Stuck in loading screen mode, but it is actually teaching you patience.',
    reversed: 'Forcing a result that clearly is not ready yet.',
  },
  {
    num: '13',
    name: 'DEATH',
    upright: 'End of an era. Drop the dead weight and move on cleanly.',
    reversed: 'Still clinging to something that expired three weeks ago.',
  },
  {
    num: '15',
    name: 'THE DEVIL',
    upright: 'Unhinged obsession arc incoming. At least it will not be boring.',
    reversed: 'Breaking a bad loop. Small victory, still counts.',
  },
  {
    num: '16',
    name: 'THE TOWER',
    upright: 'Chaos clears the board. Something shaky finally snaps so you can rebuild.',
    reversed: 'You barely dodged a disaster. Do not tempt fate twice.',
  },
  {
    num: '17',
    name: 'THE STAR',
    upright: 'Rare calm energy. The next few days are actually looking decent.',
    reversed: 'Doomscrolling is stealing your momentum. Close the tab.',
  },
  {
    num: '18',
    name: 'THE MOON',
    upright: 'Weird dreams, vague vibes, half-truths. Wait for morning clarity.',
    reversed: 'The fog lifts. You finally see the situation for what it is.',
  },
  {
    num: '19',
    name: 'THE SUN',
    upright: 'Main character week. Actually enjoy it instead of waiting for a catch.',
    reversed: 'Good news is there, you are just being stubbornly pessimistic.',
  },
  {
    num: '21',
    name: 'THE WORLD',
    upright: 'Chapter closed cleanly. Take the lap and pick the next side quest.',
    reversed: '95% done. Stop leaving the last 5% on read.',
  },
];

const POSITIONS: Array<'PAST' | 'PRESENT' | 'NEXT'> = ['PAST', 'PRESENT', 'NEXT'];

function drawSpread(): DrawnCard[] {
  const pool = [...DECK];
  const drawn: DrawnCard[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const [card] = pool.splice(idx, 1);
    drawn.push({
      ...card,
      position: POSITIONS[i],
      isReversed: Math.random() < 0.35,
    });
  }
  return drawn;
}

export default function TarotReader({
  currentUserName,
  members,
}: {
  currentUserName: string;
  members: Member[];
}) {
  const [mode, setMode] = useState<'self' | 'member'>('self');
  const [selectedId, setSelectedId] = useState<string>(members[0]?.id || '');
  const [spread, setSpread] = useState<DrawnCard[] | null>(null);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);

  const selectedMember = members.find((m) => m.id === selectedId);
  const targetName =
    mode === 'self'
      ? currentUserName
      : selectedMember?.display_name || selectedMember?.username || 'member';

  function handleDraw() {
    setSpread(drawSpread());
    setPosted(false);
  }

  async function handlePostToShoutbox() {
    if (!spread || posting) return;
    setPosting(true);
    const summary = spread
      .map((c) => `${c.position}: ${c.name}${c.isReversed ? ' (R)' : ''}`)
      .join(' | ');
    const fd = new FormData();
    fd.set('message', `TAROT [${targetName}] -> ${summary}`.slice(0, 280));
    await sendShout(fd);
    setPosting(false);
    setPosted(true);
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 font-mono text-xs">
        <button
          type="button"
          onClick={() => {
            setMode('self');
            setSpread(null);
            setPosted(false);
          }}
          className={`flex items-center justify-center gap-1.5 border-2 border-[#2c2119] px-3 py-2 font-bold uppercase tracking-wider ${
            mode === 'self'
              ? 'bg-[#5c1922] text-[#f4ead2] shadow-[2px_2px_0_#f26ca7]'
              : 'bg-[#fbf7ed] text-[#2c2119]'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span>for me</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('member');
            setSpread(null);
            setPosted(false);
          }}
          className={`flex items-center justify-center gap-1.5 border-2 border-[#2c2119] px-3 py-2 font-bold uppercase tracking-wider ${
            mode === 'member'
              ? 'bg-[#131a2e] text-[#f4ead2] shadow-[2px_2px_0_#4a8fe7]'
              : 'bg-[#fbf7ed] text-[#2c2119]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>for a member</span>
        </button>
      </div>

      {/* Member Picker */}
      {mode === 'member' && (
        <div className="space-y-1">
          <label className="block font-mono text-[10px] uppercase tracking-widest text-[#5e5548]">
            select target
          </label>
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setSpread(null);
              setPosted(false);
            }}
            className="w-full border-2 border-[#2c2119] bg-[#fffdf8] px-2.5 py-2 font-mono text-xs text-[#2c2119]"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.display_name || m.username || 'member'}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Draw Action */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDraw}
          className="retro-btn flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider"
        >
          {spread ? <RotateCcw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{spread ? 'draw again' : `read ${mode === 'self' ? 'my' : targetName + "'s"} cards`}</span>
        </button>

        {spread && (
          <button
            type="button"
            disabled={posting || posted}
            onClick={handlePostToShoutbox}
            className="flex items-center gap-1.5 border-2 border-[#2c2119] bg-[#131a2e] px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#f4ead2] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5 text-[#f26ca7]" />
            <span>{posted ? 'sent to shoutbox' : posting ? 'sending...' : 'drop in shoutbox'}</span>
          </button>
        )}
      </div>

      {/* Drawn 3-Card Spread */}
      {spread && (
        <div className="space-y-2 pt-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5c1922] font-bold">
            spread for {targetName} {'//'} 3-card pull
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {spread.map((card) => (
              <div
                key={card.position}
                className="flex flex-col justify-between border-2 border-[#2c2119] bg-[#131a2e] p-3 text-[#f4ead2] shadow-[4px_4px_0_#2c2119]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between border-b border-dashed border-[#23304f] pb-1.5 font-mono text-[10px] uppercase tracking-widest">
                    <span className="text-[#4a8fe7] font-bold">{card.position}</span>
                    <span className="text-[#7b88a8]">#{card.num}</span>
                  </div>
                  <div className="py-1 text-center">
                    <h3
                      className="text-xl tracking-wide text-[#f4ead2]"
                      style={{ fontFamily: 'var(--font-gothic)' }}
                    >
                      {card.name}
                    </h3>
                    <span
                      className={`mt-1 inline-block border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest ${
                        card.isReversed
                          ? 'border-[#f26ca7] bg-[#f26ca7]/15 text-[#f26ca7]'
                          : 'border-[#4a8fe7] bg-[#4a8fe7]/15 text-[#4a8fe7]'
                      }`}
                    >
                      {card.isReversed ? 'reversed' : 'upright'}
                    </span>
                  </div>
                </div>
                <p className="mt-2 border-t border-[#23304f] pt-2 text-[11px] leading-snug text-[#d6dce8]">
                  {card.isReversed ? card.reversed : card.upright}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
