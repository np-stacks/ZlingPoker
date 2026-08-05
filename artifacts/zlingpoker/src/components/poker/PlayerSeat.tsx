import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Player, useSocket } from '@/context/SocketContext';
import { Card, CardSize } from './Card';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { evaluateHandName } from './HandDisplay';
import { playCardSound } from '@/lib/audio';
import { Eye, EyeOff } from 'lucide-react';
import { useCheat } from '@/context/CheatContext';
import { getNameTagOption } from '@/lib/themes';


const TIMER_SECS = 20;

interface PlayerSeatProps {
  seatIndex: number;
  player: Player | undefined;
  isCurrentPlayer: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  isActive: boolean;
  canSit: boolean;
  /** True when the player would be sitting during a live hand — they join next round */
  sitPending?: boolean;
  onSit: () => void;
  compact?: boolean;
  cardSize?: CardSize;
  /** When true the nametag renders above the cards (for top-half seats) */
  flip?: boolean;
}

export function PlayerSeat({
  seatIndex,
  player,
  isCurrentPlayer,
  isDealer,
  isSmallBlind,
  isBigBlind,
  isActive,
  canSit,
  sitPending = false,
  onSit,
  compact = false,
  cardSize = 'sm',
  flip = false,
}: PlayerSeatProps) {
  const { myPlayerId, roomState, actionNotices, lastHandResult } = useSocket();
  const { peekEnabled, peekedPlayers } = useCheat();

  const gameState = roomState?.gameState;
  const mode = roomState?.mode ?? 'regular';
  const isMe = player?.id === myPlayerId;
  const isFolded = player?.folded ?? false;
  const isAFK = (player?.afk || !player?.connected) ?? false;

  const ntOption = player?.nameTagId && player.nameTagId !== 'none'
    ? getNameTagOption(player.nameTagId)
    : null;
  const ntBorderColor: string | null = ntOption ? ntOption.borderColor : null;
  const ntGlow = !!(ntOption?.glowColor);
  const ntFire = false;
  const ntRainbow = false;
  const isEliminated = (player?.isBot ?? false) && (player?.chips === 0) && !(player?.allIn ?? false);
  const isShowdown = gameState?.phase === 'showdown';
  const showActive = isActive && !isFolded && !isShowdown;
  const handActive = !!gameState && gameState.phase !== 'showdown';

  // isWinner: true for any winner, including uncontested pots (drives opacity / loser-dim exclusion)
  const isWinner = isShowdown
    && !!lastHandResult?.winners.find(w => w.playerId === player?.id);
  const winnerBestCardIds = useMemo(() => {
    if (!isShowdown || !lastHandResult || !player) return new Set<string>();
    if (lastHandResult.uncontested && !player.showCards) return new Set<string>();
    const pots = lastHandResult.sidePotResults;
    const mainPotWinners = pots.length > 0 ? pots[0].winners : lastHandResult.winners;
    const entry = mainPotWinners.find(w => w.playerId === player.id);
    return new Set(entry?.cards.map(c => c.id) ?? []);
  }, [isShowdown, lastHandResult, player?.id, player?.showCards]);

  // ── Latched showdown display state ──────────────────────────────────────
  // All latches persist until the next hand's hole cards arrive so there's
  // no premature flash of full opacity when game state resets between hands.
  const [latchedWinner, setLatchedWinner] = useState(false);
  const [latchedWinnerCardIds, setLatchedWinnerCardIds] = useState(new Set<string>());
  // Loser latch: dim non-winners for the full showdown duration
  const [latchedIsLoser, setLatchedIsLoser] = useState(false);
  // Folded latch: keep grayscale until new cards arrive
  const [latchedFolded, setLatchedFolded] = useState(false);
  const prevCardCountRef2 = useRef(0);

  useEffect(() => {
    if (isWinner) {
      setLatchedWinner(true);
      setLatchedWinnerCardIds(winnerBestCardIds);
    }
  }, [isWinner]);

  useEffect(() => {
    if (isFolded) setLatchedFolded(true);
  }, [isFolded]);

  useEffect(() => {
    // Once we see a hand result during showdown, latch the loser state for
    // everyone who is not the winner — this survives lastHandResult clearing
    if (isShowdown && !!lastHandResult && !isWinner && !!player) {
      setLatchedIsLoser(true);
    }
  }, [isShowdown, !!lastHandResult, isWinner, player?.id]);

  useEffect(() => {
    const count = player?.holeCards.length ?? 0;
    // New hand — clear all showdown latches when fresh hole cards arrive
    if (count > 0 && prevCardCountRef2.current === 0) {
      setLatchedWinner(false);
      setLatchedWinnerCardIds(new Set());
      setLatchedIsLoser(false);
      setLatchedFolded(false);
    }
    prevCardCountRef2.current = count;
  }, [player?.holeCards.length]);

  const effectiveIsWinner = latchedWinner || isWinner;
  const effectiveWinnerCardIds = latchedWinner ? latchedWinnerCardIds : winnerBestCardIds;
  // Folded: keep grayscale even after game phase resets
  const effectiveFolded = isFolded || latchedFolded;
  // Loser: dim until new hand (but winners override, folded handled separately)
  const effectiveIsLoser = (latchedIsLoser || (isShowdown && !!lastHandResult && !effectiveIsWinner)) && !effectiveFolded;

  const [hideLocally, setHideLocally] = useState(false);

  const prevHoleCardCountRef = useRef(0);
  useEffect(() => {
    const count = player?.holeCards.length ?? 0;
    if (isMe && count > 0 && prevHoleCardCountRef.current === 0) {
      playCardSound(count, 0.55);
      setHideLocally(false);
    }
    if (count === 0) setHideLocally(false);
    prevHoleCardCountRef.current = count;
  }, [player?.holeCards.length]);

  const showTimerBorder = isActive && !isMe && !isShowdown && !!player;
  const [timerWidth, setTimerWidth] = useState(100);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (!showTimerBorder) { setTimerWidth(100); return; }
    const deadline = gameState?.turnDeadline;
    const tick = () => {
      if (!deadline) { setTimerWidth(100); return; }
      const remaining = Math.max(0, deadline - Date.now());
      setTimerWidth(Math.min(100, (remaining / (TIMER_SECS * 1000)) * 100));
    };
    tick();
    timerIntervalRef.current = setInterval(tick, 250);
    return () => { if (timerIntervalRef.current) clearInterval(timerIntervalRef.current); };
  }, [showTimerBorder, gameState?.currentPlayerSeatIndex, gameState?.phase, gameState?.turnDeadline]);

  const timerColor = timerWidth > 53 ? '#00d4ff' : timerWidth > 27 ? '#fbbf24' : '#ef4444';

  const handName = useMemo(() => {
    if (!player || !gameState) return '';
    if (peekEnabled && !isMe) {
      const peeked = peekedPlayers.find(p => p.id === player.id);
      if (peeked && peeked.holeCards.length > 0 && gameState.phase !== 'preflop') {
        return evaluateHandName(peeked.holeCards as any, gameState.communityCards);
      }
      return '';
    }
    if (player.holeCards.length === 0) return '';
    // Folded players only show a hand name if they've explicitly revealed their cards
    if (isFolded && !player.showCards) return '';
    if (gameState.phase === 'showdown') {
      if (isMe || player.showCards) {
        return evaluateHandName(player.holeCards, gameState.communityCards);
      }
      return '';
    }
    if (!isMe || gameState.phase === 'preflop') return '';
    return evaluateHandName(player.holeCards, gameState.communityCards);
  }, [isMe, peekEnabled, peekedPlayers, player?.id, player?.holeCards, player?.showCards, gameState?.communityCards, gameState?.phase, isFolded]);

  const isSpecialHand = ['Royal Flush', 'Straight Flush'].includes(handName);

  const notices = player ? (actionNotices[player.seatIndex] ?? []) : [];

  // Check if any player has a pending seat request for this seat
  const requestingPlayer = roomState?.players.find(p => p.seatRequest?.seatIndex === seatIndex) ?? null;
  const iAmRequesting = requestingPlayer?.id === myPlayerId;

  if (!player) {
    // Show pending request state if someone is requesting this seat
    if (requestingPlayer) {
      return (
        <div className="flex flex-col items-center justify-center w-9 h-9 gap-0.5">
          <div
            className="w-8 h-8 rounded-full border-2 border-dashed flex flex-col items-center justify-center leading-none gap-0"
            style={{
              borderColor: iAmRequesting ? 'rgba(251,191,36,0.7)' : 'rgba(255,255,255,0.2)',
              background: iAmRequesting ? 'rgba(251,191,36,0.08)' : 'rgba(255,255,255,0.04)',
            }}
            title={iAmRequesting ? 'Awaiting host approval…' : `${requestingPlayer.name} is requesting this seat`}
          >
            {iAmRequesting ? (
              <>
                <span className="text-[6px] font-black" style={{ color: 'rgba(251,191,36,0.9)' }}>WAIT</span>
                <span className="text-[5px] opacity-70" style={{ color: 'rgba(251,191,36,0.7)' }}>ING</span>
              </>
            ) : (
              <>
                <span className="text-[5.5px] font-black truncate max-w-[26px] px-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                  {requestingPlayer.name.slice(0, 4)}
                </span>
                <span className="text-[4.5px] opacity-60" style={{ color: 'rgba(255,255,255,0.25)' }}>REQ</span>
              </>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center w-9 h-9">
        {canSit ? (
          sitPending ? (
            // Mid-hand: seat will be claimed for the next round
            <button
              onClick={onSit}
              title="Join next hand"
              className="w-8 h-8 rounded-full border-2 border-dashed border-amber-500/50 hover:border-amber-400/80 hover:bg-amber-500/15 text-amber-500/60 hover:text-amber-400 transition-all duration-200 font-bold flex flex-col items-center justify-center leading-none gap-0"
            >
              <span className="text-[7px] font-black">SIT</span>
              <span className="text-[5.5px] opacity-70">NEXT</span>
            </button>
          ) : (
            // Lobby / between hands: normal sit button
            <button
              onClick={onSit}
              className="w-8 h-8 rounded-full border-2 border-dashed border-white/20 hover:border-cyan-500/60 hover:bg-cyan-500/10 hover:text-cyan-400 transition-all duration-200 font-bold text-[9px] flex items-center justify-center"
              style={{ color: 'rgba(255,255,255,0.30)' }}
            >
              Sit
            </button>
          )
        ) : (
          <div className="w-5 h-5 rounded-full border border-dashed border-white/8" />
        )}
      </div>
    );
  }

  const cardCount = player.holeCards.length > 0 ? player.holeCards.length : (player.cardCount || 0);

  // Opacity / filter tiers:
  //   winner    → full opacity
  //   loser     → 65% (clearly secondary, still readable — went in but lost)
  //   folded    → 40% + grayscale (most faded — didn't contest)
  //   eliminated → 30% + grayscale
  const wrapperOpacity = isEliminated ? 0.3
    : effectiveFolded ? 0.4
    : effectiveIsLoser ? 0.75
    : 1;
  const wrapperFilter = (isEliminated || effectiveFolded) ? 'grayscale(1)' : 'none';

  return (
    <div
      className="relative flex items-center gap-1 flex-col"
      style={{ opacity: wrapperOpacity, filter: wrapperFilter, transition: 'opacity 0.3s ease, filter 0.3s ease' }}
    >

      {/* Action / win notices + in-pot — appear on the outer side relative to table center */}
      <div className={cn(
        'absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 pointer-events-none w-max z-20',
        flip ? 'bottom-full pb-1' : 'top-full pt-1',
      )}>
        <AnimatePresence>
          {notices.map((notice, i) => (
            <motion.div
              key={`${notice.text}-${i}`}
              initial={{ opacity: 0, y: 6, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.85 }}
              transition={{ duration: 0.18 }}
              className="px-2 py-0.5 rounded-full font-black uppercase tracking-wide whitespace-nowrap text-[11px]"
              style={
                notice.type === 'win'
                  ? { background: 'var(--notice-win-bg)', border: '1px solid var(--notice-win-border)', color: 'var(--notice-win-text)' }
                  : notice.type === 'side-win'
                  ? { background: 'var(--notice-sidewin-bg)', border: '1px solid var(--notice-sidewin-border)', color: 'var(--notice-sidewin-text)' }
                  : { background: 'var(--notice-bg)', border: '1px solid var(--notice-border)', color: 'var(--notice-text)' }
              }
            >
              {notice.text}
            </motion.div>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {handActive && (player.totalBetThisHand > 0 || player.allIn) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-1"
            >
              <span className="font-mono" style={{ fontSize: 10, color: 'var(--ui-text-dim)' }}>in pot</span>
              <span
                className="font-mono font-bold whitespace-nowrap"
                style={{
                  fontSize: 12,
                  color: player.allIn ? '#f97316' : '#fbbf24',
                  textShadow: player.allIn ? '0 0 8px rgba(249,115,22,0.5)' : 'none',
                }}
              >
                ${player.totalBetThisHand.toLocaleString()}
              </span>
              {player.allIn && (
                <span className="text-orange-400 font-black uppercase" style={{ fontSize: 9 }}>all-in</span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Cards */}
      <AnimatePresence>
        {cardCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6, scale: 0.88, transition: { duration: 0.38 } }}
            transition={{ duration: 0.25 }}
            className="relative flex items-start"
          >
            {isMe && (
              <button
                onClick={() => setHideLocally(v => !v)}
                className="mr-1 mt-0.5 transition-colors shrink-0"
                style={{ color: 'rgba(255,255,255,0.25)' }}
                title={hideLocally ? 'Show hand' : 'Hide hand'}
              >
                {hideLocally
                  ? <EyeOff className="w-3 h-3" />
                  : <Eye className="w-3 h-3" />
                }
              </button>
            )}
            <div className="flex">
              {(() => {
                const overlap = cardSize === 'mini' ? -8 : cardSize === 'xs' ? -9 : -10;
                const peekedForPlayer = peekEnabled && !isMe
                  ? peekedPlayers.find(p => p.id === player.id)?.holeCards
                  : undefined;
                const displayCards = peekedForPlayer ?? player.holeCards;
                const cards = displayCards.length > 0
                  ? displayCards.map((card, i) => {
                      const isWinCard = effectiveIsWinner && effectiveWinnerCardIds.has(card.id);
                      return (
                      <motion.div
                        key={`${card.id}-${i}`}
                        initial={{ opacity: 0, y: -14, rotateY: 90, scale: 0.85 }}
                        animate={{ opacity: 1, y: 0, rotateY: 0, scale: 1 }}
                        transition={{ delay: i * 0.14, duration: 0.3, type: 'spring', stiffness: 210, damping: 18 }}
                        className="transition-transform duration-200 hover:-translate-y-1 rounded-md"
                        style={{
                          zIndex: i,
                          marginLeft: i === 0 ? 0 : overlap,
                          filter: isWinCard
                            ? 'brightness(1.25) sepia(0.45) saturate(2.5) drop-shadow(0 0 6px rgba(212,175,55,0.75))'
                            : undefined,
                        }}
                      >
                        <Card
                          card={card}
                          size={cardSize}
                          faceDown={peekedForPlayer ? false : ((!isMe && !player.showCards && !isShowdown) || (isMe && hideLocally))}
                          className="shadow-md"
                        />
                      </motion.div>
                      );
                    })
                  : Array.from({ length: cardCount }).map((_, i) => (
                      <motion.div
                        key={`hidden-${i}`}
                        initial={{ opacity: 0, y: -14, rotateY: 90, scale: 0.85 }}
                        animate={{ opacity: 1, y: 0, rotateY: 0, scale: 1 }}
                        transition={{ delay: i * 0.14, duration: 0.3, type: 'spring', stiffness: 210, damping: 18 }}
                        style={{ zIndex: i, marginLeft: i === 0 ? 0 : overlap }}
                      >
                        <Card
                          card={{ suit: 'hidden', rank: 'HIDDEN', id: `h-${i}` }}
                          size={cardSize}
                          faceDown
                          className="shadow-md"
                        />
                      </motion.div>
                    ));
                return cards;
              })()}
            </div>

            {isFolded && (
              <div className="absolute inset-0 flex items-center justify-center z-20">
                <span className="text-red-400 font-black uppercase px-1 rounded" style={{ fontSize: 7, background: 'rgba(0,0,0,0.80)' }}>
                  fold
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Player info panel */}
      <div className="flex flex-col items-center gap-0.5">
        <div className="flex items-center gap-1">
        {/* Position badges */}
        <div className="flex flex-col gap-px">
          {isDealer && (
            <div className="w-3.5 h-3.5 rounded-full bg-white text-black font-black flex items-center justify-center border border-gray-300 text-[6px]">D</div>
          )}
          {isSmallBlind && (
            <div className="w-3.5 h-3.5 rounded-full bg-blue-600 text-white font-black flex items-center justify-center border border-blue-400 text-[6px]">S</div>
          )}
          {isBigBlind && (
            <div className="w-3.5 h-3.5 rounded-full bg-yellow-500 text-black font-black flex items-center justify-center border border-yellow-300 text-[6px]">B</div>
          )}
        </div>

        {/* Name + chips panel */}
        <div
          className={cn(
            'relative px-1.5 py-0.5 border text-center transition-all duration-300 overflow-hidden',
            !ntOption?.clipPath && 'rounded-md',
            showActive
              ? 'border-blue-500 shadow-md shadow-blue-500/30 scale-105'
              : isMe
              ? 'border-cyan-400/65'
              : isAFK
              ? 'border-orange-500/40 bg-orange-500/5'
              : 'border-white/10'
          )}
          style={{
            ...((): React.CSSProperties => {
              if (isAFK) return {};
              if (ntOption) {
                const bgIsImg = ntOption.background.includes('gradient') || ntOption.background.startsWith('url(');
                const bgImage = ntOption.backgroundPattern
                  ? (bgIsImg
                      ? `${ntOption.backgroundPattern}, ${ntOption.background}`
                      : ntOption.backgroundPattern)
                  : (bgIsImg ? ntOption.background : undefined);
                const bgColor = bgIsImg ? undefined : ntOption.background;
                const bgSize = ntOption.backgroundPatternSize
                  ? (bgIsImg
                      ? `${ntOption.backgroundPatternSize}, auto`
                      : ntOption.backgroundPatternSize)
                  : undefined;
                return { backgroundImage: bgImage, backgroundColor: bgColor, backgroundSize: bgSize };
              }
              if (showActive) return { background: 'var(--ui-seat-active-bg)' };
              return { background: isMe ? 'var(--ui-seat-me-bg)' : 'var(--ui-seat-bg)' };
            })(),
            backdropFilter: 'blur(8px)',
            minWidth: 68,
            clipPath: !showActive ? (ntOption?.clipPath ?? undefined) : undefined,
            ...(ntRainbow && !showActive ? {
              borderColor: '#a855f7',
              boxShadow: '0 0 0 1px #a855f7, 0 0 8px rgba(168,85,247,0.6), 0 0 16px rgba(0,212,255,0.3)',
            } : ntFire && !showActive ? {
              borderColor: '#f97316',
              boxShadow: '0 0 0 1px #f97316, 0 0 10px rgba(249,115,22,0.7), 0 0 18px rgba(239,68,68,0.3)',
            } : ntGlow && ntBorderColor && !showActive ? {
              borderColor: ntBorderColor,
              boxShadow: `0 0 0 1px ${ntBorderColor}, 0 0 10px ${ntBorderColor}99, 0 0 20px ${ntBorderColor}44`,
            } : ntBorderColor && !showActive ? {
              borderColor: ntBorderColor,
              boxShadow: `0 0 4px ${ntBorderColor}44`,
            } : effectiveIsWinner && !showActive ? {
              borderColor: 'rgba(234,179,8,0.9)',
              boxShadow: '0 0 0 1.5px rgba(234,179,8,0.75), 0 0 10px rgba(234,179,8,0.45), 0 0 22px rgba(234,179,8,0.18)',
            } : {
              boxShadow: isMe && !showActive ? '0 0 0 1px rgba(34,211,238,0.18), inset 0 0 6px rgba(34,211,238,0.05)' : undefined,
            }),
          }}
        >
          {showActive && (
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-cyan-400 animate-pulse" />
          )}

          <div
            className={cn('font-bold truncate leading-tight max-w-[96px] text-[11px] transition-opacity duration-300', isAFK && 'opacity-30')}
            style={{ color: ntOption ? ntOption.textColor : 'var(--ui-text)' }}
          >
            {player.name}
            {isMe && <span className="ml-0.5 text-[9px]" style={{ color: ntOption ? `${ntOption.textColor}88` : 'rgba(34,211,238,0.5)' }}>(You)</span>}
          </div>

          <div
            className={cn('font-mono font-bold leading-tight text-[11px] transition-opacity duration-300', isAFK && 'opacity-30')}
            style={{ color: ntOption ? (ntOption.chipColor ?? ntOption.textColor) : '#facc15' }}
          >
            ${player.chips.toLocaleString()}
          </div>

          {/* ELIMINATED stamp */}
          {isEliminated && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span
                className="font-black uppercase tracking-widest select-none"
                style={{
                  fontSize: 10,
                  color: 'rgba(239,68,68,0.9)',
                  border: '1.5px solid rgba(239,68,68,0.6)',
                  borderRadius: 3,
                  padding: '1px 4px',
                  transform: 'rotate(-18deg)',
                  lineHeight: 1,
                }}
              >
                out
              </span>
            </div>
          )}

          {/* AWAY stamp */}
          <AnimatePresence>
            {isAFK && (
              <motion.div
                key="away-stamp"
                initial={{ opacity: 0, scale: 1.3 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.3 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <span
                  className="font-black uppercase tracking-widest select-none"
                  style={{
                    fontSize: 11,
                    color: 'rgba(251,146,60,0.9)',
                    border: '1.5px solid rgba(251,146,60,0.7)',
                    borderRadius: 3,
                    padding: '1px 4px',
                    transform: 'rotate(-18deg)',
                    textShadow: '0 0 8px rgba(251,146,60,0.4)',
                    letterSpacing: '0.12em',
                    lineHeight: 1,
                  }}
                >
                  away
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Timer bar */}
          {showTimerBorder && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] rounded-b-lg overflow-hidden bg-white/5">
              <div
                className="h-full"
                style={{ width: `${timerWidth}%`, background: timerColor, transition: 'width 1s linear, background 0.5s' }}
              />
            </div>
          )}
        </div>

        </div>

        {/* Hand name badge — below the nametag row so it doesn't shift horizontal layout */}
        {handName && !(isMe && hideLocally) && (
          <motion.div
            key={handName}
            initial={{ opacity: 0, y: -2, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="rounded-md px-1.5 py-px border whitespace-nowrap text-[9px]"
            style={{
              background: isSpecialHand ? 'rgba(255,45,120,0.12)' : 'rgba(0,212,255,0.08)',
              borderColor: isSpecialHand ? 'rgba(255,45,120,0.45)' : 'rgba(0,212,255,0.3)',
              color: isSpecialHand ? '#ff2d78' : '#00d4ff',
              backdropFilter: 'blur(8px)',
            }}
          >
            {handName}
          </motion.div>
        )}
      </div>
    </div>
  );
}
