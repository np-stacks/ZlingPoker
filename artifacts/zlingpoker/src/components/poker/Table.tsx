import React, { useEffect, useRef, useState } from 'react';
import { useSocket } from '@/context/SocketContext';
import { PlayerSeat } from './PlayerSeat';
import { Card, CardSize } from './Card';
import { AnimatePresence, motion } from 'framer-motion';
import { playCardSound } from '@/lib/audio';
import { useFeltOption } from '@/context/ThemeContext';

import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';

type SeatPos = { top: string; left: string; tx: string; ty: string; flip: boolean; sitTop?: string };

// Landscape seat positions — designed for 900×520 logical canvas
// Top row all share the same top%, bottom row all share the same top%,
// side seats share the same left% — rectangular alignment, not oval.
const SEATS_LANDSCAPE: SeatPos[] = [
  { top: '12%', left: '50%', tx: '-50%', ty:    '0%', flip: true  },  // 0 top-center
  { top: '12%', left: '78%', tx: '-50%', ty:    '0%', flip: true  },  // 1 top-right
  { top: '50%', left: '94%', tx: '-100%',ty:  '-50%', flip: false },  // 2 right
  { top: '89%', left: '78%', tx: '-50%', ty: '-100%', flip: false },  // 3 bottom-right
  { top: '89%', left: '50%', tx: '-50%', ty: '-100%', flip: false },  // 4 bottom-center
  { top: '89%', left: '22%', tx: '-50%', ty: '-100%', flip: false },  // 5 bottom-left
  { top: '50%', left:  '6%', tx:    '0%',ty:  '-50%', flip: false },  // 6 left
  { top: '12%', left: '22%', tx: '-50%', ty:    '0%', flip: true  },  // 7 top-left
];

// Portrait seat positions — designed for 390×680 logical canvas
// Right column (seats 1,2,3) all share left: 96% tx:-100%; left column (5,6,7) all share left: 4% tx:0%
const SEATS_PORTRAIT: SeatPos[] = [
  { top:  '4%', left: '50%', tx: '-50%', ty:    '0%', flip: true  },  // 0 top-center
  { top: '15%', left: '99%', tx: '-100%',ty:    '0%', flip: true  },  // 1 right-top
  { top: '50%', left: '99%', tx: '-100%',ty:  '-50%', flip: false },  // 2 right-middle
  { top: '83%', left: '99%', tx: '-100%',ty: '-100%', flip: false, sitTop: '91%' },  // 3 right-bottom
  { top: '94%', left: '50%', tx: '-50%', ty: '-100%', flip: false, sitTop: '97%' },  // 4 bottom-center
  { top: '83%', left:  '1%', tx:    '0%',ty: '-100%', flip: false, sitTop: '91%' },  // 5 left-bottom
  { top: '50%', left:  '1%', tx:    '0%',ty:  '-50%', flip: false },  // 6 left-middle
  { top: '15%', left:  '1%', tx:    '0%',ty:    '0%', flip: true  },  // 7 left-top
];

// Two configs — ScaledView handles all scaling, these only pick
// which card sizes and felt insets fit the logical canvas dimensions.
const LANDSCAPE_CFG = {
  feltInset:    '20% 18%',
  seatCardSize: 'xs'  as CardSize,
  commCardSize: 'sm'  as CardSize,
  commCardPh:   { width: 52, height: 78 },
  potText:      'text-xl',
  phaseText:    'text-[10px]',
};

const PORTRAIT_CFG = {
  feltInset:    '12% 11%',
  seatCardSize: 'mini' as CardSize,
  commCardSize: 'xs'   as CardSize,
  commCardPh:   { width: 42, height: 63 },
  potText:      'text-base',
  phaseText:    'text-[8px]',
};

const PHASE_LABEL: Record<string, string> = {
  preflop: 'Pre-Flop', flop: 'The Flop', turn: 'The Turn',
  river: 'The River', showdown: '— Showdown —',
};

interface TableProps { portrait?: boolean; onSitRequest?: (seatIndex: number) => void }

export function Table({ portrait = false, onSitRequest }: TableProps) {
  const { socket, roomState, myPlayerId, lastHandResult } = useSocket();
  const [, setLocation] = useLocation();
  const prevCommunityCountRef = useRef(0);
  const prevCommCountForLatch = useRef(0);
  const lastOffsetRef = useRef(0);

  const cfg = portrait ? PORTRAIT_CFG : LANDSCAPE_CFG;
  const SEAT_POSITIONS = portrait ? SEATS_PORTRAIT : SEATS_LANDSCAPE;

  const communityCount = roomState?.gameState?.communityCards.length ?? 0;
  useEffect(() => {
    if (communityCount > prevCommunityCountRef.current)
      playCardSound(communityCount - prevCommunityCountRef.current, 0.5);
    prevCommunityCountRef.current = communityCount;
  }, [communityCount]);

  const [latchedWinnerCommIds, setLatchedWinnerCommIds] = useState(new Set<string>());
  useEffect(() => {
    if (!lastHandResult || lastHandResult.uncontested) return;
    const pots = lastHandResult.sidePotResults;
    const mainPotWinners = pots.length > 0 ? pots[0].winners : lastHandResult.winners;
    // Build the set of winning-hand card IDs
    const winningIds = new Set(mainPotWinners.flatMap(w => w.cards.map(c => c.id)));
    // Only keep IDs that are actually community cards on the board right now.
    // This filters out hole-card IDs and any stale IDs from a previous hand,
    // preventing false gold highlights on community cards.
    const communityIds = new Set(roomState?.gameState?.communityCards.map(c => c.id) ?? []);
    setLatchedWinnerCommIds(new Set([...winningIds].filter(id => communityIds.has(id))));
  }, [lastHandResult]);
  useEffect(() => {
    if (communityCount === 0 && prevCommCountForLatch.current > 0) setLatchedWinnerCommIds(new Set());
    prevCommCountForLatch.current = communityCount;
  }, [communityCount]);

  const feltOpt = useFeltOption();

  if (!roomState) return null;

  const { players, gameState, phase, hostId } = roomState;
  const isHost = myPlayerId === hostId;
  const myPlayer = players.find(p => p.id === myPlayerId);
  const isLobby = phase === 'lobby';
  const isHandActive = !isLobby && !!gameState && gameState.phase !== 'showdown';
  const isBotTable = roomState.isBotTable ?? false;
  const botTableWon = roomState.botTableWon ?? false;
  const botTableLost = roomState.botTableLost ?? false;
  const isPaused = roomState.paused ?? false;
  const botsRemaining = roomState.players.filter(p => p.isBot && p.chips > 0).length;
  const botsEliminated = roomState.players.filter(p => p.isBot && p.chips <= 0).length;

  let offset = lastOffsetRef.current;
  if (myPlayer && myPlayer.seatIndex !== -1) {
    offset = (4 - myPlayer.seatIndex + 8) % 8;
    lastOffsetRef.current = offset;
  }
  const getVisualIndex = (seatIdx: number) => (seatIdx + offset) % 8;

  const handleSit = (seatIndex: number) => {
    if (onSitRequest) { onSitRequest(seatIndex); } else { socket?.emit('choose-seat', { seatIndex }); }
  };
  const handleStartGame = () => { if (socket && isHost) socket.emit('start-game'); };

  const seatedCount = players.filter(p => p.seatIndex !== -1 && !p.afk).length;
  const communityMax = 5;
  const lastAction = roomState.chat.filter(m => m.isSystem && !m.text.startsWith('---')).slice(-1)[0]?.text;

  return (
    <div className="w-full h-full flex items-center justify-center overflow-visible">
      <div className="relative w-full h-full overflow-visible">

        {/* Felt oval */}
        <div className="absolute pointer-events-none" style={{
          inset: cfg.feltInset, borderRadius: 48,
          backgroundImage: feltOpt.felt,
          border: `12px solid ${feltOpt.rail}`,
          boxShadow: `0 0 0 3px ${feltOpt.railGlow}, 0 16px 60px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.07)`,
          zIndex: 0,
        }}>
          {/* Pattern overlay — clipped inside the decorative border so patterns don't bleed past it */}
          {feltOpt.feltOverlay && (
            <div className="absolute pointer-events-none overflow-hidden" style={{
              inset: 7,
              borderRadius: 41,
              backgroundImage: feltOpt.feltOverlay,
              backgroundSize: feltOpt.feltOverlaySize ?? undefined,
              backgroundPosition: feltOpt.feltOverlayPosition ?? undefined,
            }} />
          )}
          {/* Inner decorative border line — sits above the pattern */}
          <div className="absolute pointer-events-none" style={{ inset: 7, borderRadius: 41, border: `1px solid ${feltOpt.innerBorder}`, zIndex: 1 }} />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.05]" style={{ borderRadius: 41, zIndex: 2 }}>
            <div className="text-center text-white">
              <div className="text-2xl font-serif font-black tracking-[0.3em]">ZLING</div>
              <div className="text-[7px] tracking-[0.5em] mt-0.5">POKER CLUB</div>
            </div>
          </div>
        </div>

        {/* Seats */}
        {Array.from({ length: 8 }).map((_, seatIdx) => {
          const playerInSeat = players.find(p => p.seatIndex === seatIdx);
          const visualIdx = getVisualIndex(seatIdx);
          const pos = SEAT_POSITIONS[visualIdx];
          // Spectators (seatIndex === -1) can always claim an empty seat.
          // During an active hand they'll be dealt in on the next round.
          const isSpectator = !myPlayer || myPlayer.seatIndex === -1;
          const canSit = !playerInSeat && isSpectator;
          return (
            <div key={seatIdx} className="absolute"
              style={{ top: canSit && pos.sitTop ? pos.sitTop : pos.top, left: pos.left, transform: `translate(${pos.tx}, ${pos.ty})`, zIndex: 10 }}>
              <PlayerSeat
                seatIndex={seatIdx}
                player={playerInSeat}
                isCurrentPlayer={myPlayerId === playerInSeat?.id}
                isDealer={gameState?.dealerSeatIndex === seatIdx}
                isSmallBlind={gameState?.smallBlindSeatIndex === seatIdx}
                isBigBlind={gameState?.bigBlindSeatIndex === seatIdx}
                isActive={gameState?.currentPlayerSeatIndex === seatIdx}
                canSit={canSit}
                sitPending={canSit && isHandActive}
                onSit={() => handleSit(seatIdx)}
                compact={portrait}
                cardSize={cfg.seatCardSize}
                flip={pos.flip}
              />
            </div>
          );
        })}

        {/* Center content */}
        <div className="absolute pointer-events-none flex items-center justify-center"
          style={{ inset: cfg.feltInset, zIndex: 20 }}>
          <div className="pointer-events-auto flex flex-col items-center gap-1 w-full px-2">

            {isLobby ? (
              isPaused ? (
                <div className="flex flex-col items-center gap-2 bg-black/30 px-5 py-3 rounded-2xl border border-yellow-500/25 backdrop-blur-sm">
                  <div className="flex items-center gap-2">
                    {/* Pause icon */}
                    <svg width="10" height="12" viewBox="0 0 10 12" fill="#fbbf24">
                      <rect x="0" y="0" width="3.5" height="12" rx="1" />
                      <rect x="6.5" y="0" width="3.5" height="12" rx="1" />
                    </svg>
                    <h2 className="text-base font-black tracking-widest" style={{ color: '#fbbf24' }}>TABLE PAUSED</h2>
                  </div>
                  <p className="text-yellow-400/50 text-[10px] text-center max-w-[140px] leading-relaxed">
                    The host has paused the game.
                  </p>
                  <div className="text-[9px] font-mono" style={{ color: 'var(--ui-text-muted)' }}>
                    Room: <span className="text-white/60 font-bold">{roomState.code}</span>
                  </div>
                  {isHost && seatedCount >= 2 && (
                    <button onClick={handleStartGame}
                      className="px-5 py-2 rounded-xl font-black text-[11px] uppercase tracking-widest text-black hover:scale-105 transition-all"
                      style={{ background: 'linear-gradient(135deg,#fbbf24,#f59e0b)', boxShadow: '0 4px 14px rgba(251,191,36,0.4)' }}>
                      Deal Next Hand
                    </button>
                  )}
                  {isHost && seatedCount < 2 && <p className="text-yellow-400/60 text-[10px] italic">Need ≥ 2 players</p>}
                  {!isHost && <p className="text-yellow-400/50 text-[10px] italic">Waiting for host…</p>}
                </div>
              ) : botTableWon ? (
                <div className="flex flex-col items-center gap-1.5 bg-black/40 px-4 py-3 rounded-2xl border border-amber-500/40 backdrop-blur-sm">
                  <div className="text-xl">🏆</div>
                  <h2 className="text-sm font-black tracking-widest" style={{ color: '#f59e0b' }}>YOU WIN!</h2>
                  <p className="text-amber-400/70 text-[10px] text-center leading-relaxed">All 7 bots eliminated</p>
                  <button onClick={() => { socket?.emit('leave-room'); setLocation('/'); }}
                    className="px-3 py-1 rounded-xl font-black text-[10px] uppercase tracking-widest hover:scale-105 transition-all"
                    style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)', color: '#000' }}>
                    Back to Lobby
                  </button>
                </div>
              ) : botTableLost ? (
                <div className="flex flex-col items-center gap-1.5 bg-black/40 px-4 py-3 rounded-2xl border border-red-500/40 backdrop-blur-sm">
                  <div className="text-xl">💸</div>
                  <h2 className="text-sm font-black tracking-widest" style={{ color: '#ef4444' }}>YOU LOST</h2>
                  <p className="text-red-400/70 text-[10px] text-center leading-relaxed">You ran out of chips</p>
                  <button onClick={() => { socket?.emit('leave-room'); setLocation('/'); }}
                    className="px-3 py-1 rounded-xl font-black text-[10px] uppercase tracking-widest hover:scale-105 transition-all"
                    style={{ background: 'linear-gradient(135deg,#ef4444,#dc2626)', color: '#fff' }}>
                    Back to Lobby
                  </button>
                </div>
              ) : isBotTable ? (
                <div className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-2xl backdrop-blur-sm"
                  style={{ background: 'rgba(20,83,45,0.45)', border: '1px solid rgba(74,222,128,0.25)' }}>
                  <div className="flex items-center gap-1">
                    <span>🤖</span>
                    <h2 className="text-[11px] font-black tracking-widest" style={{ color: '#4ade80' }}>BOT TABLE</h2>
                  </div>
                  {botsEliminated > 0 && (
                    <div className="text-[9px]">
                      <span style={{ color: 'rgba(74,222,128,0.85)' }}>{botsEliminated} elim'd</span>
                      <span className="mx-1" style={{ color: 'rgba(255,255,255,0.20)' }}>·</span>
                      <span style={{ color: 'rgba(134,239,172,0.5)' }}>{botsRemaining} left</span>
                    </div>
                  )}
                  <div className="text-[8px] font-mono" style={{ color: 'rgba(134,239,172,0.4)' }}>
                    Room: <span style={{ color: 'rgba(134,239,172,0.7)' }}>{roomState.code}</span>
                  </div>
                  {isHost && seatedCount >= 2 && (
                    <button onClick={handleStartGame}
                      className="px-4 py-1.5 rounded-xl font-black text-[10px] uppercase tracking-widest hover:scale-105 transition-all"
                      style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)', color: '#000', boxShadow: '0 4px 14px rgba(245,158,11,0.4)' }}>
                      ⚡ DEAL NEXT HAND
                    </button>
                  )}
                  {(!isHost || seatedCount < 2) && (
                    <p className="text-[9px] italic" style={{ color: isHost ? 'rgba(250,204,21,0.6)' : 'rgba(0,212,255,0.5)' }}>
                      {isHost ? 'Need ≥ 2 to deal' : 'Waiting for host…'}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 bg-black/30 px-5 py-3 rounded-2xl border border-white/8 backdrop-blur-sm">
                  <h2 className="text-base font-black text-white tracking-widest">LOBBY</h2>
                  <p className="text-white/40 text-[10px] text-center max-w-[140px] leading-relaxed">
                    Choose a seat, then wait for the host to start.
                  </p>
                  <div className="text-[9px] font-mono" style={{ color: 'var(--ui-text-muted)' }}>
                    Room: <span className="text-white/60 font-bold">{roomState.code}</span>
                  </div>
                  {isHost && seatedCount >= 2 && (
                    <button onClick={handleStartGame}
                      className="px-6 py-2 rounded-xl font-black text-[11px] uppercase tracking-widest text-black hover:scale-105 transition-all"
                      style={{ background: 'linear-gradient(135deg,#00d4ff,#0ea5e9)', boxShadow: '0 4px 14px rgba(0,212,255,0.4)' }}>
                      START GAME
                    </button>
                  )}
                  {isHost && seatedCount < 2 && <p className="text-yellow-400/60 text-[10px] italic">Need ≥ 2 players</p>}
                  {!isHost && <p className="text-cyan-400/60 text-[10px] italic">Waiting for host…</p>}
                </div>
              )
            ) : gameState ? (
              <div className="flex flex-col items-center gap-1 w-full">
                <div className="flex items-center gap-1">
                  <span className="uppercase tracking-[0.2em] font-bold text-[9px]" style={{ color: 'rgba(255,255,255,0.30)' }}>Pot</span>
                  <span className={cn('font-mono font-black text-yellow-400', cfg.potText)}
                    style={{ textShadow: '0 0 12px rgba(250,204,21,0.4)' }}>
                    ${gameState.pot.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-0.5 px-1.5 py-1 flex-nowrap">
                  <AnimatePresence>
                    {gameState.communityCards.map((card, i) => (
                      <motion.div key={`${card.id}-${i}`}
                        initial={{ opacity: 0, scale: 0.5, rotateY: 90 }}
                        animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                        transition={{ delay: i * 0.06, duration: 0.24, type: 'spring', stiffness: 230 }}
                        className="rounded-md flex-shrink-0"
                        style={latchedWinnerCommIds.has(card.id) ? {
                          filter: 'brightness(1.25) sepia(0.45) saturate(2.5) drop-shadow(0 0 5px rgba(212,175,55,0.7))',
                        } : undefined}>
                        <Card card={card} size={cfg.commCardSize} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  {Array.from({ length: Math.max(0, communityMax - gameState.communityCards.length) }).map((_, i) => (
                    <div key={`empty-${i}`}
                      className="rounded-md border border-dashed border-white/10"
                      style={{ width: cfg.commCardPh.width, minWidth: cfg.commCardPh.width, height: cfg.commCardPh.height, minHeight: cfg.commCardPh.height, flexShrink: 0, background: 'var(--ui-surface)' }} />
                  ))}
                </div>

                <div className={cn('uppercase tracking-[0.25em] font-bold', cfg.phaseText)} style={{ color: 'rgba(255,255,255,0.30)' }}>
                  {PHASE_LABEL[gameState.phase] ?? gameState.phase}
                </div>

                {lastAction && !portrait && (
                  <div className="text-[9px] italic text-center whitespace-nowrap" style={{ color: 'rgba(255,255,255,0.35)' }}>{lastAction}</div>
                )}
              </div>
            ) : null}

          </div>
        </div>

      </div>
    </div>
  );
}
