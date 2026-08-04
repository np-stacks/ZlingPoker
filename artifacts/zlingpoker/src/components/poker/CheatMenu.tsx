import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useSocket } from '@/context/SocketContext';
import { useCheat } from '@/context/CheatContext';
import { cn } from '@/lib/utils';

const PASSWORD = 'iliekpoker';

type MenuPhase = 'locked' | 'password' | 'open' | 'hidden';
type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs' | 'joker';
type Rank = '2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'10'|'J'|'Q'|'K'|'A'|'JOKER';
type DeckType = 'regular' | 'jokers' | 'infinite';
interface CardSpec { suit: Suit; rank: Rank }
interface HoleAssignment { playerId: string; cards: CardSpec[] }
interface RankingAssignment { playerId: string; ranking: string }
interface PeekedCard { suit: string; rank: string; upcoming: boolean }

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const SUIT_SYM: Record<string, string> = { spades:'♠', hearts:'♥', diamonds:'♦', clubs:'♣', joker:'★' };
const SUIT_COLOR: Record<string, string> = {
  spades: '#e2e8f0', hearts: '#f87171', diamonds: '#f87171', clubs: '#e2e8f0', joker: '#a78bfa',
};
const HAND_RANKINGS_REGULAR = [
  'Royal Flush','Straight Flush','Four of a Kind','Full House',
  'Flush','Straight','Three of a Kind','Two Pair','One Pair','High Card',
];
const HAND_RANKINGS_JOKER = [
  'Five of a Kind',
  'Royal Flush','Straight Flush','Four of a Kind','Full House',
  'Flush','Straight','Three of a Kind','Two Pair','One Pair','High Card',
];
const HAND_RANKINGS_INFINITE = [
  'Six of a Kind',
  'Flush Five','Flush House','Five of a Kind','Flush Four',
  'Royal Flush','Straight Flush',
  'Flush Three','Four of a Kind','Full House',
  'Two Flush Pair','Flush','Straight',
  'Flush Pair','Castle','Three of a Kind','Two Pair','One Pair','High Card',
];

const DARK_SELECT: React.CSSProperties = { backgroundColor: '#111827', color: '#f3f4f6' };
const DARK_OPTION: React.CSSProperties = { backgroundColor: '#111827', color: '#f3f4f6' };

function cardKey(c: { suit: string; rank: string }) { return `${c.suit}:${c.rank}`; }

function MiniCard({ suit, rank, upcoming = false, selected = false, onClick, empty = false }: {
  suit?: string; rank?: string; upcoming?: boolean; selected?: boolean; onClick?: () => void; empty?: boolean;
}) {
  const color = suit ? (SUIT_COLOR[suit] ?? '#e2e8f0') : '#e2e8f0';
  const sym = suit ? (SUIT_SYM[suit as Suit] ?? suit) : '';
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border transition-all',
        'w-[42px] h-[54px] shrink-0',
        empty
          ? selected
            ? 'border-purple-400 border-dashed bg-purple-500/10'
            : onClick
              ? 'border-white/20 border-dashed bg-transparent hover:border-purple-400/50 hover:bg-purple-500/5 cursor-pointer'
              : 'border-white/8 border-dashed bg-transparent cursor-default'
          : selected
            ? 'border-purple-400 bg-purple-500/20 cursor-pointer'
            : onClick
              ? cn(
                  'cursor-pointer',
                  upcoming
                    ? 'border-yellow-500/50 bg-yellow-500/10 hover:border-yellow-400/80 hover:bg-yellow-500/15'
                    : 'border-white/25 bg-white/8 hover:border-white/40',
                )
              : upcoming
                ? 'border-yellow-500/30 bg-yellow-500/6 cursor-default'
                : 'border-white/20 bg-white/6 cursor-default',
      )}
      style={empty ? undefined : { opacity: upcoming ? 0.85 : 1 }}
    >
      {empty ? (
        onClick ? <span className="text-white/20 text-sm">+</span> : null
      ) : (
        <>
          <span className="text-[12px] font-bold font-mono leading-none" style={{ color }}>{rank === 'JOKER' ? '🃏' : rank}</span>
          {rank !== 'JOKER' && <span className="text-[11px] leading-none mt-0.5" style={{ color }}>{sym}</span>}
          {upcoming && <span className="text-[7px] text-yellow-400/70 leading-none mt-0.5">↑</span>}
        </>
      )}
    </button>
  );
}

function CardPicker({
  selectedKeys,
  maxSelect,
  onToggle,
  usedKeys,
  deckType = 'regular',
  externalJokerCount: externalJokerCountProp,
}: {
  selectedKeys: Set<string>;
  maxSelect: number;
  onToggle: (c: CardSpec) => void;
  usedKeys?: Set<string>;
  deckType?: DeckType;
  externalJokerCount?: number;
}) {
  const isInfinite = deckType === 'infinite';
  const showJokers = deckType === 'jokers' || deckType === 'infinite';

  return (
    <div className="rounded-lg border border-white/10 overflow-hidden" style={{ background: 'rgba(0,0,0,0.35)' }}>
      {SUITS.map(suit => (
        <div key={suit} className="flex items-center gap-px p-1 border-b border-white/5" style={{ borderBottomWidth: showJokers ? 1 : undefined }}>
          <span className="w-4 text-[10px] font-bold shrink-0 text-center" style={{ color: SUIT_COLOR[suit] }}>
            {SUIT_SYM[suit]}
          </span>
          <div className="flex flex-wrap gap-px">
            {RANKS.map(rank => {
              const c: CardSpec = { suit: suit as Suit, rank: rank as Rank };
              const key = cardKey(c);
              const isSelected = selectedKeys.has(key);
              const isExternallyUsed = !isInfinite && (usedKeys?.has(key) && !isSelected);
              const isFull = !isSelected && selectedKeys.size >= maxSelect;
              const disabled = isFull || isExternallyUsed;
              return (
                <button
                  key={rank}
                  disabled={disabled}
                  onClick={() => !disabled && onToggle(c)}
                  className={cn(
                    'w-7 h-6 rounded text-[10px] font-bold font-mono transition-colors border',
                    isSelected
                      ? 'border-opacity-80'
                      : disabled
                        ? 'opacity-20 cursor-not-allowed border-transparent bg-transparent'
                        : 'border-transparent bg-white/5 hover:bg-white/12',
                  )}
                  style={isSelected ? {
                    background: `${SUIT_COLOR[suit]}22`,
                    borderColor: SUIT_COLOR[suit],
                    color: SUIT_COLOR[suit],
                  } : { color: SUIT_COLOR[suit] }}
                >
                  {rank}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {showJokers && (() => {
        const c: CardSpec = { suit: 'joker' as Suit, rank: 'JOKER' as Rank };
        const key = cardKey(c);
        const isSelected = selectedKeys.has(key);
        const maxJokers = isInfinite ? 99 : 2;
        const externalJokerCount = externalJokerCountProp !== undefined
          ? externalJokerCountProp
          : ((usedKeys?.has(key) && !isSelected) ? 1 : 0);
        const isExternallyUsed = !isInfinite && externalJokerCount >= maxJokers;
        const isFull = !isSelected && selectedKeys.size >= maxSelect;
        const disabled = isFull || isExternallyUsed;
        return (
          <div className="flex items-center gap-px p-1">
            <span className="w-4 text-[10px] font-bold shrink-0 text-center" style={{ color: '#a78bfa' }}>★</span>
            <div className="flex gap-px">
              <button
                disabled={disabled}
                onClick={() => !disabled && onToggle(c)}
                className={cn(
                  'h-6 px-2.5 rounded text-[10px] font-bold transition-colors border',
                  isSelected
                    ? 'border-opacity-80'
                    : disabled
                      ? 'opacity-20 cursor-not-allowed border-transparent bg-transparent'
                      : 'border-transparent bg-white/5 hover:bg-white/12',
                )}
                style={isSelected ? {
                  background: '#a78bfa22',
                  borderColor: '#a78bfa',
                  color: '#a78bfa',
                } : { color: '#a78bfa' }}
              >
                Joker
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function Toggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label?: string }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none" onClick={onToggle}>
      {label && <span className="text-[11px] text-white/55">{label}</span>}
      <div
        className={cn(
          'relative h-4 w-7 rounded-full transition-colors',
          on ? 'bg-purple-600' : 'bg-white/15',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform shadow',
            on ? 'translate-x-3.5' : 'translate-x-0.5',
          )}
        />
      </div>
    </label>
  );
}

function SectionHeader({ num, title, open, onToggle, active }: {
  num: number; title: string; open: boolean; onToggle: () => void; active?: boolean;
}) {
  return (
    <button onClick={onToggle} className="w-full flex items-center justify-between px-3 py-2 text-left">
      <div className="flex items-center gap-2">
        <span
          className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-black shrink-0"
          style={{ background: 'rgba(124,58,237,0.3)', color: '#a78bfa' }}
        >
          {num}
        </span>
        <span className={cn('text-[12px] font-bold', active ? 'text-green-400' : 'text-white/70')}>{title}</span>
      </div>
      <span className="text-white/25 text-[10px]">{open ? '▲' : '▼'}</span>
    </button>
  );
}

export function CheatMenu() {
  const { socket, roomState, myPlayerId } = useSocket();
  const { peekEnabled, setPeekEnabled, peekedPlayers, setPeekedPlayers } = useCheat();

  const [phase, setPhase] = useState<MenuPhase>('locked');
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState(false);
  const pwRef = useRef<HTMLInputElement>(null);

  const deckType: DeckType = (roomState?.deckType as DeckType) ?? 'regular';
  const maxCommunity = 5;
  const holeCount = 2;
  const seatedPlayers = (roomState?.players ?? []).filter(p => p.seatIndex >= 0);
  const gameActive = !!roomState?.gameState;
  const handNumber = roomState?.gameState?.handNumber;

  // My own hole cards
  const myHoleCards = (roomState?.players ?? []).find(p => p.id === myPlayerId)?.holeCards ?? [];
  const amSeated = (roomState?.players ?? []).find(p => p.id === myPlayerId)?.seatIndex ?? -1;

  // Community card state
  const [communityMode, setCommunityMode] = useState<'current' | 'next'>('next');
  const [nextSlots, setNextSlots] = useState<(CardSpec | null)[]>(() => Array(6).fill(null));
  const [confirmedSlots, setConfirmedSlots] = useState<(CardSpec | null)[]>(() => Array(6).fill(null));
  const [communityDirty, setCommunityDirty] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [peekedCommunity, setPeekedCommunity] = useState<PeekedCard[]>([]);

  // Current-round community card editing
  const [selectedCurrentSlot, setSelectedCurrentSlot] = useState<number | null>(null);
  const [currentEdits, setCurrentEdits] = useState<Record<number, CardSpec>>({});

  // My Cards editing
  const [myHoleSlot, setMyHoleSlot] = useState<number | null>(null);
  const [myHoleEdits, setMyHoleEdits] = useState<(CardSpec | null)[]>([null, null]);

  // Section state
  const [sec1Open, setSec1Open] = useState(false);
  const [sec2Open, setSec2Open] = useState(false);

  // Option 1: hole cards
  const [holeAssignments, setHoleAssignments] = useState<HoleAssignment[]>([]);
  const [addingHolePlayer, setAddingHolePlayer] = useState('');
  const [pickingHoleCards, setPickingHoleCards] = useState<CardSpec[]>([]);

  // Option 2: rankings
  const [rankingAssignments, setRankingAssignments] = useState<RankingAssignment[]>([]);
  const [addingRankPlayer, setAddingRankPlayer] = useState('');
  const [addingRanking, setAddingRanking] = useState(HAND_RANKINGS_REGULAR[0]);

  const confirmedSlotsRef = useRef(confirmedSlots);
  useEffect(() => { confirmedSlotsRef.current = confirmedSlots; }, [confirmedSlots]);

  const dragControls = useDragControls();

  // ── Auto-clear hole/ranking/community-next assignments when the next hand begins
  const prevHandNumberRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (handNumber === undefined) {
      prevHandNumberRef.current = undefined;
      return;
    }
    if (prevHandNumberRef.current !== undefined && handNumber !== prevHandNumberRef.current) {
      setHoleAssignments([]);
      setRankingAssignments([]);
      const cleared = Array(6).fill(null) as (CardSpec | null)[];
      setNextSlots(cleared);
      setConfirmedSlots(cleared);
      setCommunityDirty(false);
      setSelectedSlot(null);
      setSelectedCurrentSlot(null);
      setCurrentEdits({});
      setMyHoleEdits([null, null]);
      setMyHoleSlot(null);
    }
    prevHandNumberRef.current = handNumber;
  }, [handNumber]);

  // ── Compatibility
  const hasNextCommunity = confirmedSlots.slice(0, maxCommunity).some(c => c !== null);
  const rankingsIncompatibleWith1 = holeAssignments.length > 0;
  const rankingsIncompatibleWithComm = hasNextCommunity;
  const rankingsIncompatible = rankingsIncompatibleWith1 || rankingsIncompatibleWithComm;

  // ── Emit cheat config (auto-apply for holes and rankings)
  const emitConfig = useCallback((
    holes: HoleAssignment[],
    rankings: RankingAssignment[],
    community: (CardSpec | null)[],
  ) => {
    if (!socket) return;
    const hasHoles = holes.length > 0;
    const hasRankings = rankings.length > 0;
    const hasCommunity = community.some(c => c !== null);

    if (!hasHoles && !hasRankings && !hasCommunity) {
      socket.emit('clear-cheat-config');
      return;
    }
    if (hasRankings) {
      socket.emit('set-cheat-config', {
        mode: 'rankings',
        holeCards: {},
        communityCards: null,
        handRankings: Object.fromEntries(rankings.map(a => [a.playerId, a.ranking])),
      });
    } else {
      socket.emit('set-cheat-config', {
        mode: 'manual',
        holeCards: Object.fromEntries(holes.map(a => [a.playerId, a.cards])),
        communityCards: hasCommunity ? community.slice(0, maxCommunity).filter(Boolean) : null,
        handRankings: {},
      });
    }
  }, [socket, maxCommunity]);

  // Auto-apply when holes or rankings change (not on mount)
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    emitConfig(holeAssignments, rankingAssignments, confirmedSlotsRef.current);
  }, [holeAssignments, rankingAssignments]);

  // ── Peek
  const requestPeek = useCallback(() => {
    if (!socket) return;
    socket.emit('cheat-peek');
  }, [socket]);

  useEffect(() => {
    if (!socket) return;
    const handler = (data: { players: { id: string; holeCards: any[] }[]; currentCommunity: PeekedCard[] }) => {
      setPeekedCommunity(data.currentCommunity ?? []);
      const players = (data.players ?? []).map(p => ({
        id: p.id,
        holeCards: p.holeCards,
      }));
      setPeekedPlayers(players);
      // Sync my hole edits to current cards if no edits pending
      setMyHoleEdits(prev => {
        const myPeeked = players.find(p => p.id === myPlayerId);
        if (!myPeeked) return prev;
        return myPeeked.holeCards.map((c: any) => ({ suit: c.suit as Suit, rank: c.rank as Rank }));
      });
    };
    socket.on('cheat-peek-result', handler);
    return () => { socket.off('cheat-peek-result', handler); };
  }, [socket, setPeekedPlayers, myPlayerId]);

  const gamePhase = roomState?.gameState?.phase;

  // Stable string that changes whenever any player's hole cards are dealt/changed.
  // Used as a trigger so we re-peek once cards are actually in players' hands,
  // not just when the hand number increments (which races ahead of dealing).
  const holeCardFingerprint = (roomState?.players ?? [])
    .map(p => `${p.id}:${(p.holeCards as any[] ?? []).length}`)
    .join(',');

  // Re-peek when: panel opens, hand changes, communityMode switches, game phase
  // changes (flop/turn/river), or hole cards are actually dealt to players.
  useEffect(() => {
    if (phase === 'open') requestPeek();
  }, [phase, handNumber, communityMode, gamePhase, holeCardFingerprint]);

  // Peek for "show other player cards" feature
  useEffect(() => {
    if (peekEnabled && phase === 'open') requestPeek();
    if (!peekEnabled) setPeekedPlayers([]);
  }, [peekEnabled]);

  // ── Sequence unlock: Ctrl+K then A B Z Y within 5 s
  const UNLOCK_SEQ = ['a', 'b', 'z', 'y'];
  const seqWaitingRef = useRef(false);
  const seqProgressRef = useRef<string[]>([]);
  const seqTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelSeq = useCallback(() => {
    seqWaitingRef.current = false;
    seqProgressRef.current = [];
    if (seqTimeoutRef.current) { clearTimeout(seqTimeoutRef.current); seqTimeoutRef.current = null; }
  }, []);

  useEffect(() => () => { cancelSeq(); }, [cancelSeq]);

  // ── Keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isCtrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      const target = e.target as HTMLElement;
      const inInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      const isKOnly = !e.ctrlKey && !e.metaKey && !e.altKey && e.key === 'k';

      if (isCtrlK) {
        e.preventDefault();
        if (phase === 'locked') {
          seqWaitingRef.current = true;
          seqProgressRef.current = [];
          if (seqTimeoutRef.current) clearTimeout(seqTimeoutRef.current);
          seqTimeoutRef.current = setTimeout(() => {
            seqWaitingRef.current = false;
            seqProgressRef.current = [];
          }, 5000);
        } else {
          cancelSeq();
          setPhase('locked');
          setPwInput('');
          setPwError(false);
          setPeekEnabled(false);
          setPeekedPlayers([]);
        }
        return;
      }

      if (seqWaitingRef.current && !inInput) {
        const key = e.key.toLowerCase();
        const expected = UNLOCK_SEQ[seqProgressRef.current.length];
        if (key === expected) {
          seqProgressRef.current = [...seqProgressRef.current, key];
          if (seqProgressRef.current.length === UNLOCK_SEQ.length) {
            cancelSeq();
            setPhase('password');
            setPwInput('');
            setPwError(false);
            setTimeout(() => pwRef.current?.focus(), 60);
          }
        } else {
          seqProgressRef.current = key === UNLOCK_SEQ[0] ? [key] : [];
        }
        return;
      }

      if (isKOnly && !inInput && (phase === 'open' || phase === 'hidden')) {
        e.preventDefault();
        setPhase(p => p === 'open' ? 'hidden' : 'open');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, cancelSeq, setPeekEnabled, setPeekedPlayers]);

  const handlePwSubmit = () => {
    if (pwInput === PASSWORD) {
      setPhase('open');
      setPwInput('');
      setPwError(false);
    } else {
      setPwError(true);
      setPwInput('');
      setTimeout(() => pwRef.current?.focus(), 30);
    }
  };

  // ── Community card helpers (next-round)
  const toggleCommunitySlotCard = (c: CardSpec) => {
    if (selectedSlot === null) return;
    const key = cardKey(c);
    const current = nextSlots[selectedSlot];
    const newSlots = [...nextSlots];
    if (current && cardKey(current) === key) {
      newSlots[selectedSlot] = null;
    } else {
      newSlots[selectedSlot] = c;
    }
    setNextSlots(newSlots);
    setCommunityDirty(true);
    if (newSlots[selectedSlot] !== null) {
      const nextEmpty = newSlots.slice(0, maxCommunity).findIndex((s, i) => i > selectedSlot! && s === null);
      setSelectedSlot(nextEmpty >= 0 ? nextEmpty : null);
    }
  };

  const saveCommunity = () => {
    setConfirmedSlots([...nextSlots]);
    setCommunityDirty(false);
    setSelectedSlot(null);
    emitConfig(holeAssignments, rankingAssignments, nextSlots);
  };

  const clearCommunity = () => {
    const cleared = Array(6).fill(null);
    setNextSlots(cleared);
    setConfirmedSlots(cleared);
    setCommunityDirty(false);
    setSelectedSlot(null);
    emitConfig(holeAssignments, rankingAssignments, cleared);
  };

  // ── Current-round community card helpers
  const toggleCurrentSlotCard = (c: CardSpec) => {
    if (selectedCurrentSlot === null) return;
    const key = cardKey(c);
    const existing = currentEdits[selectedCurrentSlot];
    if (existing && cardKey(existing) === key) {
      const next = { ...currentEdits };
      delete next[selectedCurrentSlot];
      setCurrentEdits(next);
    } else {
      setCurrentEdits(prev => ({ ...prev, [selectedCurrentSlot]: c }));
      setSelectedCurrentSlot(null);
    }
  };

  const saveCurrentEdits = () => {
    if (!socket) return;
    Object.entries(currentEdits).forEach(([idx, c]) => {
      socket.emit('cheat-set-community-card', { index: Number(idx), suit: c.suit, rank: c.rank });
    });
    setCurrentEdits({});
    setSelectedCurrentSlot(null);
    setTimeout(requestPeek, 150);
  };

  // ── My Cards helpers
  const toggleMyHoleCard = (c: CardSpec) => {
    if (myHoleSlot === null) return;
    const newEdits = [...myHoleEdits];
    newEdits[myHoleSlot] = c;
    setMyHoleEdits(newEdits);
    const nextSlotIdx = myHoleSlot === 0 && newEdits[1] === null ? 1 : null;
    setMyHoleSlot(nextSlotIdx);
  };

  const saveMyHoles = () => {
    if (!socket) return;
    const cards = myHoleEdits.filter(Boolean) as CardSpec[];
    if (cards.length === 0) return;
    socket.emit('cheat-set-my-holes', { cards });
    setMyHoleSlot(null);
    setTimeout(requestPeek, 150);
  };

  // ── Hole card helpers
  const holeUsedKeys = new Set<string>(
    deckType === 'infinite' ? [] : holeAssignments.flatMap(a => a.cards).map(cardKey)
  );
  const jokerExternalCount = deckType === 'jokers'
    ? holeAssignments
        .filter(a => a.playerId !== addingHolePlayer)
        .reduce((cnt, a) => cnt + a.cards.filter(c => c.rank === 'JOKER').length, 0)
    : 0;
  const holePlusCommUsedKeys = new Set<string>([
    ...holeUsedKeys,
    ...(deckType !== 'infinite' ? confirmedSlots.filter(Boolean).map(c => cardKey(c!)) : []),
  ]);

  const addHoleAssignment = () => {
    if (!addingHolePlayer || pickingHoleCards.length !== holeCount) return;
    const newAssignments = [
      ...holeAssignments.filter(a => a.playerId !== addingHolePlayer),
      { playerId: addingHolePlayer, cards: [...pickingHoleCards] },
    ];
    setHoleAssignments(newAssignments);
    setPickingHoleCards([]);
    setAddingHolePlayer('');
  };

  const toggleHolePickCard = (c: CardSpec) => {
    const key = cardKey(c);
    const idx = pickingHoleCards.findIndex(x => cardKey(x) === key);
    if (idx >= 0 && deckType !== 'infinite') {
      setPickingHoleCards(prev => prev.filter((_, i) => i !== idx));
    } else if (pickingHoleCards.length < holeCount) {
      setPickingHoleCards(prev => [...prev, c]);
    }
  };

  const removeHole = (pid: string) => {
    setHoleAssignments(prev => prev.filter(a => a.playerId !== pid));
  };

  // ── Ranking helpers
  const handRankingsList = deckType === 'jokers' ? HAND_RANKINGS_JOKER
    : deckType === 'infinite' ? HAND_RANKINGS_INFINITE
    : HAND_RANKINGS_REGULAR;
  const effectiveRanking = handRankingsList.includes(addingRanking) ? addingRanking : handRankingsList[0];
  const addRankingAssignment = () => {
    if (!addingRankPlayer || rankingsIncompatible) return;
    setRankingAssignments(prev => [
      ...prev.filter(a => a.playerId !== addingRankPlayer),
      { playerId: addingRankPlayer, ranking: effectiveRanking },
    ]);
    setAddingRankPlayer('');
  };

  const removeRanking = (pid: string) => {
    setRankingAssignments(prev => prev.filter(a => a.playerId !== pid));
  };

  const getPlayerName = (id: string) => seatedPlayers.find(p => p.id === id)?.name ?? id;

  if (phase === 'locked' || phase === 'hidden') {
    if (phase === 'hidden') return null;
    return null;
  }

  // ── Password modal
  if (phase === 'password') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center"
        style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      >
        <motion.div
          initial={{ scale: 0.92, y: 8 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="rounded-2xl border border-white/10 p-6 flex flex-col gap-3"
          style={{ background: 'var(--ui-panel-bg)', minWidth: 260 }}
        >
          <input
            ref={pwRef}
            type="password"
            value={pwInput}
            onChange={e => { setPwInput(e.target.value); setPwError(false); }}
            onKeyDown={e => { if (e.key === 'Enter') handlePwSubmit(); if (e.key === 'Escape') setPhase('locked'); }}
            placeholder="Password"
            autoFocus
            className={cn(
              'w-full rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none border transition-colors',
              pwError
                ? 'border-red-500/60 bg-red-500/8'
                : 'border-white/10 bg-white/5 focus:border-purple-500/50',
            )}
          />
          {pwError && <p className="text-[11px] text-red-400/80 text-center -mt-1">Incorrect password</p>}
          <button
            onClick={handlePwSubmit}
            className="w-full rounded-xl py-2 text-sm font-bold transition-colors"
            style={{ background: 'rgba(124,58,237,0.3)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.35)' }}
          >
            Enter
          </button>
        </motion.div>
      </motion.div>
    );
  }

  // ── Open panel
  // Cards already dealt to other (non-me) players — grey them out in all pickers
  // Keys for ALL dealt hole cards — includes own cards from roomState plus
  // every player's cards from the last peek (which contains actual suit/rank data).
  const dealtToOthersKeys = new Set<string>();
  if (deckType !== 'infinite') {
    // Own hole cards are always visible in roomState
    (roomState?.players ?? []).forEach(p => {
      (p.holeCards as any[] ?? []).forEach((c: any) => {
        if (c.suit !== 'hidden') dealtToOthersKeys.add(cardKey(c));
      });
    });
    // Peeked players contain actual card data (not 'hidden') for all players
    peekedPlayers.forEach(p => {
      (p.holeCards ?? []).forEach((c: any) => {
        if (c.suit !== 'hidden') dealtToOthersKeys.add(cardKey(c));
      });
    });
  }

  // Already-revealed community cards (can't use them again in any picker)
  const revealedCommunityKeys = new Set<string>();
  if (deckType !== 'infinite') {
    peekedCommunity.filter(c => !c.upcoming).forEach(c => revealedCommunityKeys.add(cardKey(c)));
  }

  const pickerSelectedKeys = selectedSlot !== null
    ? new Set(nextSlots[selectedSlot] ? [cardKey(nextSlots[selectedSlot]!)] : [])
    : new Set<string>();

  const pickerUsedKeys = new Set<string>();
  if (deckType !== 'infinite') {
    nextSlots.slice(0, maxCommunity).forEach((c, i) => {
      if (c && i !== selectedSlot) pickerUsedKeys.add(cardKey(c));
    });
  }

  // Current round picker state
  const currentPickerSelectedKeys = selectedCurrentSlot !== null
    ? new Set(currentEdits[selectedCurrentSlot] ? [cardKey(currentEdits[selectedCurrentSlot]!)] : [])
    : new Set<string>();

  const currentPickerUsedKeys = new Set<string>([...dealtToOthersKeys]);
  if (deckType !== 'infinite') {
    peekedCommunity.forEach((pc, i) => {
      if (!pc.upcoming && i !== selectedCurrentSlot) currentPickerUsedKeys.add(cardKey(pc));
    });
    Object.entries(currentEdits).forEach(([idx, c]) => {
      if (Number(idx) !== selectedCurrentSlot) currentPickerUsedKeys.add(cardKey(c));
    });
  }

  // My hole picker — empty selectedKeys so the picker is never "full-blocked".
  // The current card is shown in the MiniCard row above; clicking any card replaces it.
  const myHolePickerKeys = new Set<string>();

  const allCommunityKeys = new Set<string>();
  if (deckType !== 'infinite') {
    peekedCommunity.forEach(c => allCommunityKeys.add(cardKey(c)));
  }

  const myHoleUsedKeys = new Set<string>([...dealtToOthersKeys, ...allCommunityKeys]);
  if (deckType !== 'infinite') {
    myHoleEdits.forEach((c, i) => {
      if (c && i !== myHoleSlot) myHoleUsedKeys.add(cardKey(c));
    });
  }

  const hasCurrentEdits = Object.keys(currentEdits).length > 0;

  return (
    <motion.div
      drag
      dragControls={dragControls}
      dragMomentum={false}
      dragElastic={0}
      initial={{ opacity: 0, x: 20, scale: 0.97 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 20, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="fixed right-3 bottom-16 z-[100] w-[340px] max-h-[82vh] flex flex-col rounded-2xl border border-purple-500/25 shadow-2xl overflow-hidden"
      style={{ background: 'var(--ui-panel-deep)', backdropFilter: 'blur(18px)', touchAction: 'none' }}
    >
      {/* ── Header (drag handle) */}
      <div
        className="flex items-center justify-between px-3 py-2.5 border-b border-white/8 shrink-0 cursor-grab active:cursor-grabbing select-none"
        onPointerDown={e => dragControls.start(e)}
      >
        <div className="flex items-center gap-2">
          <span className="text-white/20 text-xs">⠿</span>
          <span className="text-[11px] font-black uppercase tracking-widest" style={{ color: '#a78bfa' }}>Cheat Menu</span>
          <span className="text-[9px] text-white/15 font-mono">K = hide</span>
        </div>
        <button
          onClick={() => { setPhase('locked'); setPeekEnabled(false); setPeekedPlayers([]); }}
          className="text-white/20 hover:text-white/60 transition-colors text-xs px-1"
          onPointerDown={e => e.stopPropagation()}
        >
          ✕
        </button>
      </div>

      {/* ── Scrollable content */}
      <div className="overflow-y-auto flex-1 p-3 flex flex-col gap-2.5">

        {/* ── Show other player cards */}
        <div
          className="flex items-center justify-between px-3 py-2 rounded-xl border border-white/8"
          style={{ background: 'rgba(255,255,255,0.03)' }}
        >
          <span className="text-[11px] text-white/55">Show other player cards</span>
          <Toggle on={peekEnabled} onToggle={() => {
            const next = !peekEnabled;
            setPeekEnabled(next);
            if (next) requestPeek();
          }} />
        </div>

        {/* ── Community cards */}
        <div
          className="flex flex-col gap-2 px-3 py-2.5 rounded-xl border border-white/8"
          style={{ background: 'rgba(255,255,255,0.03)' }}
        >
          {/* Mode toggle */}
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-white/50">Community Cards</span>
            <div
              className="flex rounded-lg overflow-hidden border border-white/10 text-[10px] font-bold"
              style={{ background: 'rgba(0,0,0,0.3)' }}
            >
              {(['current', 'next'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => { setCommunityMode(m); setSelectedSlot(null); setSelectedCurrentSlot(null); }}
                  className={cn(
                    'px-2.5 py-1 transition-colors capitalize',
                    communityMode === m
                      ? 'text-white'
                      : 'text-white/30 hover:text-white/55',
                  )}
                  style={communityMode === m ? { background: 'rgba(124,58,237,0.4)' } : undefined}
                >
                  {m === 'current' ? 'Current Round' : 'Next Round'}
                </button>
              ))}
            </div>
          </div>

          {/* ── CURRENT ROUND tab */}
          {communityMode === 'current' && (
            <>
              {!gameActive ? (
                <p className="text-[10px] text-white/25 text-center">No active hand</p>
              ) : (
                <>
                  <div className="flex gap-1 flex-wrap">
                    {Array.from({ length: maxCommunity }).map((_, i) => {
                      const pc = peekedCommunity[i];
                      const edit = currentEdits[i];
                      const displayCard = edit ?? pc;
                      if (displayCard) {
                        const isUpcoming = !pc || pc.upcoming;
                        return (
                          <MiniCard
                            key={i}
                            suit={displayCard.suit}
                            rank={displayCard.rank}
                            upcoming={isUpcoming && !edit}
                            selected={selectedCurrentSlot === i || !!edit}
                            onClick={isUpcoming ? () => setSelectedCurrentSlot(selectedCurrentSlot === i ? null : i) : undefined}
                          />
                        );
                      }
                      return <MiniCard key={i} empty />;
                    })}
                  </div>

                  <AnimatePresence initial={false}>
                    {selectedCurrentSlot !== null && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-1">
                          <div className="text-[10px] text-white/30 mb-1.5">
                            Replace upcoming card {selectedCurrentSlot + 1}
                            {currentEdits[selectedCurrentSlot] && (
                              <button
                                onClick={() => {
                                  const next = { ...currentEdits };
                                  delete next[selectedCurrentSlot];
                                  setCurrentEdits(next);
                                  setSelectedCurrentSlot(null);
                                }}
                                className="ml-2 text-red-400/60 hover:text-red-400 transition-colors"
                              >
                                ✕ clear
                              </button>
                            )}
                          </div>
                          <CardPicker
                            selectedKeys={currentPickerSelectedKeys}
                            maxSelect={1}
                            usedKeys={currentPickerUsedKeys}
                            onToggle={toggleCurrentSlotCard}
                            deckType={deckType}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {(hasCurrentEdits || selectedCurrentSlot !== null) && (
                    <div className="flex items-center gap-2 justify-end">
                      {hasCurrentEdits && (
                        <button
                          onClick={() => { setCurrentEdits({}); setSelectedCurrentSlot(null); }}
                          className="text-[10px] text-white/25 hover:text-red-400 transition-colors"
                        >
                          Clear
                        </button>
                      )}
                      {hasCurrentEdits && (
                        <button
                          onClick={saveCurrentEdits}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors"
                          style={{ background: 'rgba(34,197,94,0.25)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }}
                        >
                          ✓ Save
                        </button>
                      )}
                    </div>
                  )}

                  {!hasCurrentEdits && peekedCommunity.every(c => !c.upcoming) && (
                    <p className="text-[10px] text-white/25 text-center">All community cards shown</p>
                  )}
                </>
              )}
            </>
          )}

          {/* ── NEXT ROUND tab */}
          {communityMode === 'next' && (
            <>
              <div className="flex gap-1 flex-wrap">
                {Array.from({ length: maxCommunity }).map((_, i) => {
                  const c = nextSlots[i];
                  return (
                    <MiniCard
                      key={i}
                      suit={c?.suit}
                      rank={c?.rank}
                      selected={selectedSlot === i}
                      empty={!c}
                      onClick={() => setSelectedSlot(selectedSlot === i ? null : i)}
                    />
                  );
                })}
              </div>

              <AnimatePresence initial={false}>
                {selectedSlot !== null && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-1">
                      <div className="text-[10px] text-white/30 mb-1.5">
                        Slot {selectedSlot + 1}
                        {nextSlots[selectedSlot] && (
                          <button
                            onClick={() => {
                              const s = [...nextSlots];
                              s[selectedSlot] = null;
                              setNextSlots(s);
                              setCommunityDirty(true);
                            }}
                            className="ml-2 text-red-400/60 hover:text-red-400 transition-colors"
                          >
                            ✕ clear
                          </button>
                        )}
                      </div>
                      <CardPicker
                        selectedKeys={pickerSelectedKeys}
                        maxSelect={1}
                        usedKeys={pickerUsedKeys}
                        onToggle={toggleCommunitySlotCard}
                        deckType={deckType}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center gap-2 justify-end">
                {nextSlots.slice(0, maxCommunity).some(c => c !== null) && (
                  <button
                    onClick={clearCommunity}
                    className="text-[10px] text-white/25 hover:text-red-400 transition-colors"
                  >
                    Clear
                  </button>
                )}
                {(communityDirty || nextSlots.slice(0, maxCommunity).some(c => c !== null)) && (
                  <button
                    onClick={saveCommunity}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors"
                    style={{ background: 'rgba(34,197,94,0.25)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }}
                  >
                    {communityDirty ? '✓ Save' : '✓ Saved'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* ── My Cards (inline, only when seated and game active) */}
        {gameActive && amSeated >= 0 && (
          <div
            className="flex flex-col gap-2 px-3 py-2.5 rounded-xl border border-white/8"
            style={{ background: 'rgba(255,255,255,0.03)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/50">My Cards</span>
              <span className="text-[9px] text-white/25">click a card to change</span>
            </div>
            <div className="flex gap-1.5 items-center">
              {Array.from({ length: holeCount }).map((_, i) => {
                const c = myHoleEdits[i] ?? (myHoleCards[i] ? { suit: myHoleCards[i].suit as Suit, rank: myHoleCards[i].rank as Rank } : null);
                return (
                  <MiniCard
                    key={i}
                    suit={c?.suit}
                    rank={c?.rank}
                    empty={!c}
                    selected={myHoleSlot === i}
                    onClick={() => setMyHoleSlot(myHoleSlot === i ? null : i)}
                  />
                );
              })}
              {myHoleEdits.some(Boolean) && (
                <button
                  onClick={saveMyHoles}
                  className="ml-auto text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors"
                  style={{ background: 'rgba(34,197,94,0.25)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }}
                >
                  ✓ Save
                </button>
              )}
            </div>

            <AnimatePresence initial={false}>
              {myHoleSlot !== null && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="overflow-hidden"
                >
                  <div className="text-[10px] text-white/30 mb-1.5">Card {myHoleSlot + 1}</div>
                  <CardPicker
                    selectedKeys={myHolePickerKeys}
                    maxSelect={1}
                    usedKeys={myHoleUsedKeys}
                    onToggle={toggleMyHoleCard}
                    deckType={deckType}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ── Section 1: Hole cards */}
        <div
          className="rounded-xl border border-white/10"
          style={{ background: 'rgba(255,255,255,0.03)' }}
        >
          <SectionHeader
            num={1}
            title="Set next round player hole cards"
            open={sec1Open}
            onToggle={() => setSec1Open(v => !v)}
            active={holeAssignments.length > 0}
          />
          <AnimatePresence initial={false}>
            {sec1Open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="overflow-hidden"
              >
                <div className="px-3 pb-3 pt-1 border-t border-white/6 flex flex-col gap-2">
                  {holeAssignments.length > 0 && (
                    <div className="flex flex-col gap-1">
                      {holeAssignments.map(a => (
                        <div key={a.playerId} className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] text-white/45">{getPlayerName(a.playerId)}:</span>
                          {a.cards.map((c, i) => (
                            <span key={i} className="text-[11px] font-bold font-mono" style={{ color: SUIT_COLOR[c.suit] }}>
                              {c.rank === 'JOKER' ? '🃏' : `${c.rank}${SUIT_SYM[c.suit]}`}
                            </span>
                          ))}
                          <button onClick={() => removeHole(a.playerId)} className="ml-auto text-white/20 hover:text-red-400 text-[10px] transition-colors">✕</button>
                        </div>
                      ))}
                    </div>
                  )}

                  <select
                    value={addingHolePlayer}
                    onChange={e => { setAddingHolePlayer(e.target.value); setPickingHoleCards([]); }}
                    className="w-full text-[11px] rounded-lg px-2 py-1.5 border border-white/10 outline-none focus:border-purple-500/50"
                    style={DARK_SELECT}
                  >
                    <option value="" style={DARK_OPTION}>Select player…</option>
                    {seatedPlayers.map(p => (
                      <option key={p.id} value={p.id} style={DARK_OPTION}>{p.name}</option>
                    ))}
                  </select>

                  {addingHolePlayer && (
                    <>
                      <div className="text-[10px] text-white/30">
                        Pick {holeCount} hole cards ({pickingHoleCards.length}/{holeCount})
                        {deckType === 'infinite' && <span className="ml-1 text-purple-400/60">∞ duplicates allowed</span>}
                      </div>
                      <CardPicker
                        selectedKeys={new Set(pickingHoleCards.map(cardKey))}
                        maxSelect={holeCount}
                        usedKeys={holePlusCommUsedKeys}
                        onToggle={toggleHolePickCard}
                        deckType={deckType}
                        externalJokerCount={jokerExternalCount}
                      />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {pickingHoleCards.map((c, i) => (
                          <span key={i} className="text-[11px] font-bold font-mono px-1.5 py-0.5 rounded border" style={{ color: SUIT_COLOR[c.suit], borderColor: `${SUIT_COLOR[c.suit]}40`, background: `${SUIT_COLOR[c.suit]}10` }}>
                            {c.rank === 'JOKER' ? '🃏' : `${c.rank}${SUIT_SYM[c.suit]}`}
                          </span>
                        ))}
                        <button
                          onClick={addHoleAssignment}
                          disabled={pickingHoleCards.length !== holeCount}
                          className="ml-auto text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors disabled:opacity-30"
                          style={{ background: 'rgba(124,58,237,0.25)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)' }}
                        >
                          Add
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Section 2: Rankings */}
        <div
          className="rounded-xl border border-white/10"
          style={{ background: 'rgba(255,255,255,0.03)' }}
        >
          <SectionHeader
            num={2}
            title="Set next round player hand rankings"
            open={sec2Open}
            onToggle={() => setSec2Open(v => !v)}
            active={rankingAssignments.length > 0}
          />
          <AnimatePresence initial={false}>
            {sec2Open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="overflow-hidden"
              >
                <div className="px-3 pb-3 pt-1 border-t border-white/6 flex flex-col gap-2">
                  {rankingsIncompatibleWith1 && (
                    <div className="text-[10px] px-2 py-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
                      ✕ Not compatible with hole card assignments (Option 1). Clear Option 1 first.
                    </div>
                  )}
                  {rankingsIncompatibleWithComm && !rankingsIncompatibleWith1 && (
                    <div className="text-[10px] px-2 py-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
                      ✕ Not compatible with next round community cards. Clear community cards first.
                    </div>
                  )}

                  {rankingAssignments.length > 0 && (
                    <div className="flex flex-col gap-1">
                      {rankingAssignments.map(a => (
                        <div key={a.playerId} className="flex items-center gap-1.5">
                          <span className="text-[11px] text-white/45">{getPlayerName(a.playerId)}:</span>
                          <span className="text-[11px] font-bold" style={{ color: '#a78bfa' }}>{a.ranking}</span>
                          <button onClick={() => removeRanking(a.playerId)} className="ml-auto text-white/20 hover:text-red-400 text-[10px] transition-colors">✕</button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className={cn('flex flex-col gap-1.5', rankingsIncompatible ? 'pointer-events-none opacity-40' : '')}>
                    <select
                      value={addingRankPlayer}
                      onChange={e => setAddingRankPlayer(e.target.value)}
                      className="w-full text-[11px] rounded-lg px-2 py-1.5 border border-white/10 outline-none focus:border-purple-500/50"
                      style={DARK_SELECT}
                    >
                      <option value="" style={DARK_OPTION}>Select player…</option>
                      {seatedPlayers.map(p => (
                        <option key={p.id} value={p.id} style={DARK_OPTION}>{p.name}</option>
                      ))}
                    </select>
                    <div className="flex gap-1.5 items-center">
                      <select
                        value={effectiveRanking}
                        onChange={e => setAddingRanking(e.target.value)}
                        className="flex-1 min-w-0 text-[11px] rounded-lg px-2 py-1.5 border border-white/10 outline-none focus:border-purple-500/50"
                        style={DARK_SELECT}
                      >
                        {handRankingsList.map(r => (
                          <option key={r} value={r} style={DARK_OPTION}>{r}</option>
                        ))}
                      </select>
                      <button
                        onClick={addRankingAssignment}
                        disabled={!addingRankPlayer || rankingsIncompatible}
                        className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors disabled:opacity-30"
                        style={{ background: 'rgba(124,58,237,0.25)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)' }}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>
    </motion.div>
  );
}
