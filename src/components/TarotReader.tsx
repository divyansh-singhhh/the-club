'use client';

import { useState } from 'react';
import {
  Sparkles,
  RotateCcw,
  Send,
  User,
  Users,
  Eye,
  Skull,
  Moon,
  Sun,
  Flame,
  Crown,
  KeyRound,
  Gem,
  Bell,
  Droplets,
  Scale,
  Shield,
  Hourglass,
  Compass,
  Ghost,
  HeartCrack,
  Zap,
  Star,
  Globe,
  Orbit,
  Wand2,
} from 'lucide-react';
import { sendShout } from '@/app/actions';

type Member = {
  id: string;
  display_name: string | null;
  username: string | null;
};

type Card = {
  num: string;
  name: string;
  slug: string;
  omen: string;
  upright: string;
  reversed: string;
  icon:
    | 'compass'
    | 'wand'
    | 'eye'
    | 'crown'
    | 'heart'
    | 'flame'
    | 'ghost'
    | 'orbit'
    | 'hourglass'
    | 'skull'
    | 'moon'
    | 'zap'
    | 'star'
    | 'sun'
    | 'globe'
    | 'key'
    | 'sparkles'
    | 'shield'
    | 'scale'
    | 'droplets'
    | 'bell'
    | 'gem';
};

type DrawnCard = Card & {
  position: 'PAST' | 'PRESENT' | 'NEXT';
  isReversed: boolean;
};

const DECK: Card[] = [
  { num: '0', name: 'THE FOOL', slug: 'fool', omen: 'cliffside & blindfold', icon: 'compass', upright: 'Zero plan, maximum confidence. Honestly it might actually work out.', reversed: 'You are about to do something mildly dumb just for the plot.' },
  { num: 'I', name: 'THE MAGICIAN', slug: 'magician', omen: 'iron key & wax seal', icon: 'wand', upright: 'You have the tools. Stop stalling and ship the thing already.', reversed: 'Suspicious amount of energy spent doing everything except the task.' },
  { num: 'II', name: 'HIGH PRIESTESS', slug: 'high-priestess', omen: 'veiled mirror', icon: 'eye', upright: 'Trust the gut feeling. Something is definitely going on behind the curtain.', reversed: 'You know the answer, you just do not want to admit it out loud.' },
  { num: 'III', name: 'THE EMPRESS', slug: 'empress', omen: 'velvet & ivy', icon: 'gem', upright: 'Good taste, stacked energy, things actually grow when you leave them alone.', reversed: 'Overgiving or over-curating until you burn out.' },
  { num: 'IV', name: 'THE EMPEROR', slug: 'emperor', omen: 'stone throne', icon: 'crown', upright: 'Locked in. Discipline actually pays off this week.', reversed: 'Control-freak energy detected. Let one thing slide.' },
  { num: 'V', name: 'THE HIEROPHANT', slug: 'hierophant', omen: 'cathedral keys', icon: 'key', upright: 'Follow the proven playbook—or at least learn the rules before breaking them.', reversed: 'Performative tradition. Question who actually wrote that rule.' },
  { num: 'VI', name: 'THE LOVERS', slug: 'lovers', omen: 'twin daggers', icon: 'heart', upright: 'Big choice coming up. Pick the option that will not annoy you tomorrow.', reversed: 'Mixed signals everywhere. Do not text back at 2 AM.' },
  { num: 'VII', name: 'THE CHARIOT', slug: 'chariot', omen: 'obsidian reins', icon: 'shield', upright: 'Tunnel vision wins. Steer hard and ignore the side chatter.', reversed: 'Flooring the gas while steering in two directions.' },
  { num: 'VIII', name: 'STRENGTH', slug: 'strength', omen: 'tamed embers', icon: 'flame', upright: 'Quiet menace energy. You are handling chaos better than you think.', reversed: 'Running on fumes and caffeine. Go drink water.' },
  { num: 'IX', name: 'THE HERMIT', slug: 'hermit', omen: 'dim lantern', icon: 'ghost', upright: 'Ghost mode activated. Solitude is fixing your brain right now.', reversed: 'You have been in the cave too long. Answer a message.' },
  { num: 'X', name: 'WHEEL OF FORTUNE', slug: 'wheel-of-fortune', omen: 'clockwork sigil', icon: 'orbit', upright: 'Sudden plot twist in your favor. Take the W without overthinking it.', reversed: 'Same loop, different day. Break one small habit today.' },
  { num: 'XI', name: 'JUSTICE', slug: 'justice', omen: 'cold balance', icon: 'scale', upright: 'Receipts catch up. Fair outcome if you keep your hands clean.', reversed: 'Dodging accountability or grading yourself way too harshly.' },
  { num: 'XII', name: 'HANGED MAN', slug: 'hanged-man', omen: 'stopped glass', icon: 'hourglass', upright: 'Stuck in loading screen mode, but it is actually teaching you patience.', reversed: 'Forcing a result that clearly is not ready yet.' },
  { num: 'XIII', name: 'DEATH', slug: 'death', omen: 'pale scythe', icon: 'skull', upright: 'End of an era. Drop the dead weight and move on cleanly.', reversed: 'Still clinging to something that expired three weeks ago.' },
  { num: 'XIV', name: 'TEMPERANCE', slug: 'temperance', omen: 'silver chalices', icon: 'droplets', upright: 'Dial the caffeine and drama back by 20%. Steady wins.', reversed: 'All-or-nothing extremes right when you need pacing.' },
  { num: 'XV', name: 'THE DEVIL', slug: 'devil', omen: 'gilded lock', icon: 'sparkles', upright: 'Unhinged obsession arc incoming. At least it will not be boring.', reversed: 'Breaking a bad loop. Small victory, still counts.' },
  { num: 'XVI', name: 'THE TOWER', slug: 'tower', omen: 'struck spire', icon: 'zap', upright: 'Chaos clears the board. Something shaky finally snaps so you can rebuild.', reversed: 'You barely dodged a disaster. Do not tempt fate twice.' },
  { num: 'XVII', name: 'THE STAR', slug: 'star', omen: 'cold light', icon: 'star', upright: 'Rare calm energy. The next few days are actually looking decent.', reversed: 'Doomscrolling is stealing your momentum. Close the tab.' },
  { num: 'XVIII', name: 'THE MOON', slug: 'moon', omen: 'moth & eclipse', icon: 'moon', upright: 'Weird dreams, vague vibes, half-truths. Wait for morning clarity.', reversed: 'The fog lifts. You finally see the situation for what it is.' },
  { num: 'XIX', name: 'THE SUN', slug: 'sun', omen: 'gilded halo', icon: 'sun', upright: 'Main character week. Actually enjoy it instead of waiting for a catch.', reversed: 'Good news is there, you are just being stubbornly pessimistic.' },
  { num: 'XX', name: 'JUDGEMENT', slug: 'judgement', omen: 'iron trumpet', icon: 'bell', upright: 'Wake-up call that actually clarifies your next move.', reversed: 'Second-guessing a decision you already made.' },
  { num: 'XXI', name: 'THE WORLD', slug: 'world', omen: 'brass compass', icon: 'globe', upright: 'Chapter closed cleanly. Take the lap and pick the next side quest.', reversed: '95% done. Stop leaving the last 5% on read.' },
];

const POSITIONS: Array<'PAST' | 'PRESENT' | 'NEXT'> = ['PAST', 'PRESENT', 'NEXT'];

function CardGlyph({ name, className }: { name: Card['icon']; className?: string }) {
  const cls = className || 'h-10 w-10';
  switch (name) {
    case 'compass': return <Compass className={cls} />;
    case 'wand': return <Wand2 className={cls} />;
    case 'eye': return <Eye className={cls} />;
    case 'crown': return <Crown className={cls} />;
    case 'heart': return <HeartCrack className={cls} />;
    case 'flame': return <Flame className={cls} />;
    case 'ghost': return <Ghost className={cls} />;
    case 'orbit': return <Orbit className={cls} />;
    case 'hourglass': return <Hourglass className={cls} />;
    case 'skull': return <Skull className={cls} />;
    case 'key': return <KeyRound className={cls} />;
    case 'zap': return <Zap className={cls} />;
    case 'star': return <Star className={cls} />;
    case 'moon': return <Moon className={cls} />;
    case 'sun': return <Sun className={cls} />;
    case 'globe': return <Globe className={cls} />;
    case 'sparkles': return <Sparkles className={cls} />;
    case 'shield': return <Shield className={cls} />;
    case 'scale': return <Scale className={cls} />;
    case 'droplets': return <Droplets className={cls} />;
    case 'bell': return <Bell className={cls} />;
    case 'gem': return <Gem className={cls} />;
  }
}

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
  const [dealKey, setDealKey] = useState(0);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);

  const selectedMember = members.find((m) => m.id === selectedId);
  const targetName =
    mode === 'self'
      ? currentUserName
      : selectedMember?.display_name || selectedMember?.username || 'member';

  function handleDraw() {
    setSpread(drawSpread());
    setFlipped({});
    setDealKey((k) => k + 1);
    setPosted(false);
  }

  function toggleCard(position: string) {
    setFlipped((prev) => ({ ...prev, [position]: !prev[position] }));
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
            setFlipped({});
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
            setFlipped({});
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
              setFlipped({});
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
          <span>{spread ? 'draw again' : `draw ${mode === 'self' ? 'my' : targetName + "'s"} cards`}</span>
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

      {/* Drawn 3-Card Victorian Spread */}
      {spread && (
        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
            <span className="text-[#5c1922] font-bold">
              spread for {targetName} {'//'} click any card to flip
            </span>
          </div>

          <div key={dealKey} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {spread.map((card, i) => {
              const isFlipped = Boolean(flipped[card.position]);
              return (
                <div
                  key={card.position}
                  className="tarot-scene tarot-card-deal h-[310px]"
                  style={{ animationDelay: `${i * 140}ms` }}
                >
                  <button
                    type="button"
                    onClick={() => toggleCard(card.position)}
                    aria-label={`Flip ${card.name} card`}
                    className={`tarot-flip-inner text-left cursor-pointer ${isFlipped ? 'is-flipped' : ''}`}
                  >
                    {/* FRONT — VICTORIAN ETCHED PLATE */}
                    <div
                      className="tarot-face flex flex-col justify-between border-[3px] border-[#2c2119] bg-[#110e12] p-2.5 text-[#e8dcc2]"
                      style={{
                        boxShadow: 'inset 0 0 0 2px #5c1922, 5px 5px 0 #120e0c',
                      }}
                    >
                      <div className="flex h-full flex-col justify-between border border-dashed border-[#8c7355]/70 p-2.5">
                        <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.2em] text-[#b8a586]">
                          <span>† {card.position}</span>
                          <span>{card.num}</span>
                        </div>

                        <div className="flex flex-col items-center justify-center gap-2 py-2">
                          <div className="relative h-36 w-full overflow-hidden border border-[#8c7355]/70 bg-[#0b090c]">
                            <img
                              src={`/tarot/${card.slug}.webp`}
                              alt={card.name}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className={`h-full w-full object-cover contrast-125 sepia-[0.25] ${
                                card.isReversed ? 'rotate-180' : ''
                              }`}
                            />
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                              <CardGlyph
                                name={card.icon}
                                className={`h-10 w-10 text-[#e8dcc2]/35 ${
                                  card.isReversed ? 'rotate-180' : ''
                                }`}
                              />
                            </div>
                          </div>
                          <h3
                            className="text-center text-2xl tracking-wide text-[#f4ead2]"
                            style={{ fontFamily: 'var(--font-gothic)' }}
                          >
                            {card.name}
                          </h3>
                          <span className="font-mono text-[9px] italic tracking-wider text-[#8c7355]">
                            {card.omen}
                          </span>
                        </div>

                        <div className="flex items-center justify-between border-t border-dashed border-[#8c7355]/50 pt-1.5 font-mono text-[9px] uppercase tracking-widest">
                          <span className={card.isReversed ? 'text-[#f26ca7]' : 'text-[#4a8fe7]'}>
                            {card.isReversed ? 'reversed' : 'upright'}
                          </span>
                          <span className="text-[#b8a586]">click to read →</span>
                        </div>
                      </div>
                    </div>

                    {/* BACK — AGED PARCHMENT MEANING */}
                    <div
                      className="tarot-face tarot-face-back flex flex-col justify-between border-[3px] border-[#2c2119] bg-gradient-to-b from-[#efe2c4] to-[#dfd0ae] p-2.5 text-[#2c2119]"
                      style={{
                        boxShadow: 'inset 0 0 0 2px #5c1922, 5px 5px 0 #5c1922',
                      }}
                    >
                      <div className="flex h-full flex-col justify-between border border-[#5c1922]/60 p-3">
                        <div className="flex items-center justify-between border-b border-dashed border-[#5c1922]/50 pb-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#5c1922]">
                          <span>{card.position}</span>
                          <span>{card.isReversed ? 'REVERSED' : 'UPRIGHT'}</span>
                        </div>

                        <div className="space-y-2 py-2">
                          <h3
                            className="text-center text-xl tracking-wide text-[#2c2119]"
                            style={{ fontFamily: 'var(--font-gothic)' }}
                          >
                            {card.name}
                          </h3>
                          <p
                            className="text-center text-xs leading-relaxed text-[#3b2e23]"
                            style={{ fontFamily: 'var(--font-serif)' }}
                          >
                            {card.isReversed ? card.reversed : card.upright}
                          </p>
                        </div>

                        <div className="border-t border-dashed border-[#5c1922]/40 pt-1.5 text-center font-mono text-[9px] uppercase tracking-widest text-[#5c1922]">
                          ← flip back
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
