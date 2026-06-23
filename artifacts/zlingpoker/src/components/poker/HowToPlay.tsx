import React, { useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades' | 'joker';
type DeckType = 'regular' | 'jokers' | 'infinite';

interface MiniCardData { rank: string; suit: Suit; important?: boolean }

function MiniCard({ rank, suit, dimmed }: MiniCardData & { dimmed?: boolean }) {
  const isRed = suit === 'hearts' || suit === 'diamonds';
  const isJoker = suit === 'joker';
  const sym: Record<Suit, string> = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠', joker: '★' };

  return (
    <div
      className={cn(
        'w-8 rounded border bg-white flex flex-col p-0.5 shadow-sm flex-shrink-0 transition-opacity',
        dimmed ? 'opacity-25' : 'opacity-100'
      )}
      style={{ height: 44, borderColor: isJoker ? '#a855f7' : '#d1d5db' }}
    >
      {isJoker ? (
        <>
          <span className="text-[7px] font-black leading-none bg-gradient-to-br from-purple-600 to-pink-500 bg-clip-text text-transparent">★</span>
          <div className="flex-1 flex items-center justify-center">
            <span className="text-[9px] font-black bg-gradient-to-br from-purple-600 to-pink-500 bg-clip-text text-transparent">JKR</span>
          </div>
        </>
      ) : (
        <>
          <span className={cn('text-[9px] font-black leading-tight', isRed ? 'text-red-600' : 'text-gray-900')}>{rank}</span>
          <div className="flex-1 flex items-center justify-center">
            <span className={cn('text-base leading-none', isRed ? 'text-red-500' : 'text-gray-800')}>{sym[suit]}</span>
          </div>
          <span className={cn('text-[7px] leading-none rotate-180 self-end', isRed ? 'text-red-600' : 'text-gray-900')}>{sym[suit]}</span>
        </>
      )}
    </div>
  );
}

function HandRow({ name, cards, desc, color = '#fff', badge }: {
  name: string; cards: MiniCardData[]; desc: string; color?: string; badge?: string;
}) {
  return (
    <div className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
      <div className="flex gap-0.5 shrink-0">
        {cards.map((c, i) => (
          <MiniCard key={i} rank={c.rank} suit={c.suit} dimmed={c.important === false} />
        ))}
      </div>
      <div className="flex flex-col gap-0.5 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-sm leading-tight" style={{ color }}>{name}</span>
          {badge && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none"
              style={{ background: 'rgba(255,255,255,0.08)', color: '#aaa' }}>{badge}</span>
          )}
        </div>
        <span className="text-[11px] text-white/40 leading-tight">{desc}</span>
      </div>
    </div>
  );
}

const S = (rank: string, important?: boolean): MiniCardData => ({ rank, suit: 'spades', important });
const H = (rank: string, important?: boolean): MiniCardData => ({ rank, suit: 'hearts', important });
const D = (rank: string, important?: boolean): MiniCardData => ({ rank, suit: 'diamonds', important });
const C = (rank: string, important?: boolean): MiniCardData => ({ rank, suit: 'clubs', important });
const JKR = (): MiniCardData => ({ rank: 'JKR', suit: 'joker', important: true });

// ── Regular Poker ─────────────────────────────────────────────────────────────
const REGULAR_HANDS = [
  { name: 'Royal Flush',     color: '#ffd700', desc: 'A K Q J 10 of the same suit',
    cards: [S('A'), S('K'), S('Q'), S('J'), S('10')] },
  { name: 'Straight Flush',  color: '#00d4ff', desc: 'Five consecutive cards of the same suit',
    cards: [H('9'), H('8'), H('7'), H('6'), H('5')] },
  { name: 'Four of a Kind',  color: '#fff',    desc: 'Four cards of the same rank',
    cards: [S('A',true), H('A',true), D('A',true), C('A',true), S('K',false)] },
  { name: 'Full House',      color: '#fff',    desc: 'Three of one rank + a pair',
    cards: [S('K'), H('K'), D('K'), H('A'), D('A')] },
  { name: 'Flush',           color: '#fff',    desc: 'Five cards of the same suit',
    cards: [S('A'), S('J'), S('8'), S('5'), S('2')] },
  { name: 'Straight',        color: '#fff',    desc: 'Five consecutive cards, any suit',
    cards: [S('10'), H('9'), D('8'), C('7'), S('6')] },
  { name: 'Three of a Kind', color: '#fff',    desc: 'Three cards of the same rank',
    cards: [S('Q',true), H('Q',true), D('Q',true), S('K',false), H('J',false)] },
  { name: 'Two Pair',        color: '#fff',    desc: 'Two different pairs',
    cards: [S('J',true), H('J',true), D('9',true), C('9',true), S('A',false)] },
  { name: 'One Pair',        color: '#fff',    desc: 'Two cards of the same rank',
    cards: [S('8',true), H('8',true), D('A',false), C('K',false), S('Q',false)] },
  { name: 'High Card',       color: '#888',    desc: 'None of the above — best card wins',
    cards: [S('A',true), H('Q',false), D('10',false), C('7',false), S('2',false)] },
];

// ── Joker Poker ───────────────────────────────────────────────────────────────
const JOKER_HANDS = [
  { name: 'Five of a Kind',       color: '#ff2d78', desc: 'All five cards the same rank (needs joker)',
    cards: [S('A'), H('A'), D('A'), C('A'), JKR()] },
  { name: 'Natural Royal Flush',  color: '#ffd700', desc: 'A K Q J 10 of the same suit — no jokers',
    cards: [S('A'), S('K'), S('Q'), S('J'), S('10')] },
  { name: 'Wild Royal Flush',     color: '#e6c200', desc: 'Royal Flush using a joker as a wild card',
    cards: [S('A'), S('K'), S('Q'), S('J'), JKR()] },
  { name: 'Straight Flush',       color: '#00d4ff', desc: 'Five consecutive cards of the same suit',
    cards: [H('9'), H('8'), H('7'), H('6'), H('5')] },
  { name: 'Four of a Kind',       color: '#fff',    desc: 'Four cards of the same rank',
    cards: [S('A',true), H('A',true), D('A',true), C('A',true), S('K',false)] },
  { name: 'Full House',           color: '#fff',    desc: 'Three of one rank + a pair',
    cards: [S('K'), H('K'), D('K'), H('A'), D('A')] },
  { name: 'Flush',                color: '#fff',    desc: 'Five cards of the same suit',
    cards: [S('A'), S('J'), S('8'), S('5'), S('2')] },
  { name: 'Straight',             color: '#fff',    desc: 'Five consecutive cards, any suit',
    cards: [S('10'), H('9'), D('8'), C('7'), S('6')] },
  { name: 'Three of a Kind',      color: '#fff',    desc: 'Three cards of the same rank',
    cards: [S('Q',true), H('Q',true), D('Q',true), S('K',false), H('J',false)] },
  { name: 'Two Pair',             color: '#fff',    desc: 'Two different pairs',
    cards: [S('J',true), H('J',true), D('9',true), C('9',true), S('A',false)] },
  { name: 'One Pair',             color: '#fff',    desc: 'Two cards of the same rank',
    cards: [S('8',true), H('8',true), D('A',false), C('K',false), S('Q',false)] },
  { name: 'High Card',            color: '#888',    desc: 'None of the above — best card wins',
    cards: [S('A',true), H('Q',false), D('10',false), C('7',false), S('2',false)] },
];

// ── Infinite Poker ────────────────────────────────────────────────────────────
const INFINITE_HANDS = [
  { name: 'Flush Five',      color: '#ff2d78', desc: 'Five identical cards — same rank and same suit',
    cards: [S('A'), S('A'), S('A'), S('A'), S('A')] },
  { name: 'Flush House',     color: '#ff5ca8', desc: 'Full House where all five cards share a suit',
    cards: [S('K'), S('K'), S('K'), S('Q'), S('Q')] },
  { name: 'Five of a Kind',  color: '#ff8cc8', desc: 'Five cards of the same rank, any suit',
    cards: [S('A'), H('A'), D('A'), C('A'), S('A')] },
  { name: 'Flush Four',      color: '#a855f7', desc: 'Four of the same rank where all four share a suit',
    cards: [S('9'), S('9'), S('9'), S('9'), H('2',false)] },
  { name: 'Royal Flush',     color: '#ffd700', desc: 'A K Q J 10 of the same suit',
    cards: [S('A'), S('K'), S('Q'), S('J'), S('10')] },
  { name: 'Straight Flush',  color: '#00d4ff', desc: 'Five consecutive cards of the same suit',
    cards: [H('9'), H('8'), H('7'), H('6'), H('5')] },
  { name: 'Four of a Kind',  color: '#fff',    desc: 'Four cards of the same rank',
    cards: [S('A',true), H('A',true), D('A',true), C('A',true), S('K',false)] },
  { name: 'Full House',      color: '#fff',    desc: 'Three of one rank + a pair',
    cards: [S('K'), H('K'), D('K'), H('A'), D('A')] },
  { name: 'Flush Three',     color: '#7dd3fc', desc: 'Three of the same rank where all three share a suit',
    cards: [H('7'), H('7'), H('7'), S('K',false), D('2',false)] },
  { name: 'Two Flush Pair',  color: '#86efac', desc: 'Two pairs, each pair sharing a suit',
    cards: [S('J'), S('J'), H('9'), H('9'), D('A',false)] },
  { name: 'Flush',           color: '#fff',    desc: 'Five cards of the same suit',
    cards: [S('A'), S('J'), S('8'), S('5'), S('2')] },
  { name: 'Straight',        color: '#fff',    desc: 'Five consecutive cards, any suit',
    cards: [S('10'), H('9'), D('8'), C('7'), S('6')] },
  { name: 'Flush Pair',      color: '#fde68a', desc: 'A pair where both cards share a suit',
    cards: [D('8'), D('8'), S('A',false), C('K',false), H('3',false)] },
  { name: 'Three of a Kind', color: '#fff',    desc: 'Three cards of the same rank',
    cards: [S('Q',true), H('Q',true), D('Q',true), S('K',false), H('J',false)] },
  { name: 'Castle',          color: '#c4b5fd', desc: 'All five cards are face cards (J Q K A) — highest face pair wins ties',
    cards: [S('A'), H('A'), D('K'), C('Q'), S('J')] },
  { name: 'Two Pair',        color: '#fff',    desc: 'Two different pairs',
    cards: [S('J',true), H('J',true), D('9',true), C('9',true), S('A',false)] },
  { name: 'One Pair',        color: '#fff',    desc: 'Two cards of the same rank',
    cards: [S('8',true), H('8',true), D('A',false), C('K',false), S('Q',false)] },
  { name: 'High Card',       color: '#888',    desc: 'None of the above — best card wins',
    cards: [S('A',true), H('Q',false), D('10',false), C('7',false), S('2',false)] },
];

// ── Tab content ───────────────────────────────────────────────────────────────

function RegularContent() {
  return (
    <div className="space-y-4">
      <div className="bg-white/3 rounded-xl p-4 border border-white/8">
        <h3 className="text-sm font-bold text-cyan-400 mb-2">How it Works</h3>
        <p className="text-xs text-white/50 leading-relaxed mb-2">
          No-Limit Texas Hold'em. Each player gets <strong className="text-white/80">2 hole cards</strong>.
          Five community cards are dealt. Best <strong className="text-white/80">5-card hand</strong> wins.
        </p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-white/50">
          {[['Pre-Flop','Bet with your 2 hole cards'], ['Flop','3 community cards'], ['Turn','1 more card'], ['River','Final card + showdown']].map(([p,d])=>(
            <div key={p} className="flex gap-2"><span className="text-cyan-400 font-semibold shrink-0">{p}:</span><span>{d}</span></div>
          ))}
        </div>
      </div>
      <p className="text-[10px] text-white/25 px-1">Faded cards are kickers — they don't contribute to the hand type.</p>
      <div>
        <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-2">Rankings (Best → Worst)</h3>
        {REGULAR_HANDS.map((h) => <HandRow key={h.name} {...h} />)}
      </div>
    </div>
  );
}

function JokerContent() {
  return (
    <div className="space-y-4">
      <div className="bg-white/3 rounded-xl p-4 border border-white/8">
        <h3 className="text-sm font-bold text-purple-400 mb-2">Joker Poker Rules</h3>
        <p className="text-xs text-white/50 leading-relaxed mb-2">
          Standard Hold'em with <strong className="text-white/80">2 Jokers</strong> shuffled in as <strong className="text-white/80">wild cards</strong>. A joker can substitute for any card to complete your best hand. Wild cards unlock special hands not available in Regular Poker.
        </p>
        <div className="bg-purple-900/20 border border-purple-500/20 rounded-lg p-3 text-xs text-white/60 leading-relaxed">
          <span className="text-purple-400 font-bold">Wild-Card Tiebreaker: </span>
          When two hands tie in rank, fewer wild cards wins. A flush with 0 jokers beats a flush with 1 joker.
        </div>
      </div>
      <p className="text-[10px] text-white/25 px-1">Faded cards are kickers. ★ = Joker wild card.</p>
      <div>
        <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-2">Rankings (Best → Worst)</h3>
        {JOKER_HANDS.map((h) => <HandRow key={h.name} {...h} />)}
      </div>
    </div>
  );
}

function InfiniteContent() {
  return (
    <div className="space-y-4">
      <div className="bg-white/3 rounded-xl p-4 border border-white/8">
        <h3 className="text-sm font-bold text-pink-400 mb-2">Infinite Poker Rules</h3>
        <p className="text-xs text-white/50 leading-relaxed mb-2">
          Each card in the deck can appear <strong className="text-white/80">any number of times</strong> — no jokers. This unlocks entirely new hand types like <strong className="text-white/80">Flush Five</strong>, <strong className="text-white/80">Five of a Kind</strong>, and <strong className="text-white/80">Castle</strong>.
        </p>
        <div className="grid grid-cols-1 gap-1 text-xs text-white/50">
          <div className="flex gap-2"><span className="text-pink-400 font-semibold shrink-0">Flush Five:</span><span>5 identical cards (same rank + same suit) — the ultimate hand</span></div>
          <div className="flex gap-2"><span className="text-pink-400 font-semibold shrink-0">Castle:</span><span>All 5 cards are face cards (J/Q/K/A), tiebreak: highest face pair</span></div>
          <div className="flex gap-2"><span className="text-pink-400 font-semibold shrink-0">Flush Pair/Three/Four:</span><span>Matching cards that share a suit, upgrading the base hand</span></div>
        </div>
      </div>
      <p className="text-[10px] text-white/25 px-1">Faded cards are kickers. Coloured names indicate Infinite-exclusive hands.</p>
      <div>
        <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-2">Rankings (Best → Worst)</h3>
        {INFINITE_HANDS.map((h) => <HandRow key={h.name} {...h} />)}
      </div>
    </div>
  );
}

// ── Tab bar ───────────────────────────────────────────────────────────────────

const TABS: { id: DeckType; label: string; color: string }[] = [
  { id: 'regular',  label: 'Regular',       color: '#00d4ff' },
  { id: 'jokers',   label: 'Joker Poker',   color: '#a855f7' },
  { id: 'infinite', label: 'Infinite',      color: '#ff2d78' },
];

function HowToPlayContent({ defaultTab }: { defaultTab: DeckType }) {
  const [tab, setTab] = useState<DeckType>(defaultTab);

  return (
    <div className="flex flex-col gap-3">
      {/* Tab bar */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all',
              tab === t.id
                ? 'text-white shadow-sm'
                : 'text-white/35 hover:text-white/60'
            )}
            style={tab === t.id ? { background: 'rgba(255,255,255,0.1)', color: t.color } : {}}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="overflow-y-auto max-h-[58vh] pr-1">
        {tab === 'regular'  && <RegularContent />}
        {tab === 'jokers'   && <JokerContent />}
        {tab === 'infinite' && <InfiniteContent />}
      </div>
    </div>
  );
}

// ── Public component ──────────────────────────────────────────────────────────

export function HowToPlay({ inModal, deckType }: { inModal?: boolean; deckType?: DeckType } = {}) {
  const defaultTab: DeckType = deckType ?? 'regular';

  if (inModal) {
    return <HowToPlayContent defaultTab={defaultTab} />;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"
          className="gap-1.5 border-white/15 bg-white/5 text-white/60 hover:text-white hover:bg-white/10 text-xs">
          <Info className="w-3.5 h-3.5" />
          How to Play
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-w-2xl border-white/10 text-white"
        style={{ background: 'var(--ui-panel-bg)', backdropFilter: 'blur(20px)' }}
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-black">
            <span style={{ color: '#00d4ff' }}>ZLING</span>
            <span style={{ color: '#ff2d78' }}>POKER</span>
            <span className="text-white/40 font-normal text-sm ml-2">Game Rules</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Hand rankings and rules for Poker
          </DialogDescription>
        </DialogHeader>
        <HowToPlayContent defaultTab={defaultTab} />
      </DialogContent>
    </Dialog>
  );
}
