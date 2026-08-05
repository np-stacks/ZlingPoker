import React, { useState, useEffect, useRef } from 'react';
import { useSocket } from '@/context/SocketContext';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import { playClickSound, playChimeSound } from '@/lib/audio';
import { useToast } from '@/hooks/use-toast';

type PreAction = 'fold' | 'check' | 'call' | 'raise' | null;

const TIMER_SECONDS = 20;

const SHOWDOWN_DURATION = 9;

export function BettingControls() {
  const { socket, roomState, myPlayerId, handResultTimestamp } = useSocket();
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [raiseInputText, setRaiseInputText] = useState('0');
  const raiseInputFocused = useRef(false);
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [preAction, setPreAction] = useState<PreAction>(null);
  const [showPing, setShowPing] = useState(false);
  const [foldWarning, setFoldWarning] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [showdownSecsLeft, setShowdownSecsLeft] = useState(SHOWDOWN_DURATION);
  const prevTurnRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const showdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { toast } = useToast();

  const me = roomState?.players.find((p) => p.id === myPlayerId);
  const gameState = roomState?.gameState;
  const bigBlind = roomState?.bigBlind ?? 10;
  const isHost = roomState?.hostId === myPlayerId;
  const isPlaying = roomState?.phase === 'playing';
  const pendingPause = roomState?.pendingPause ?? false;
  const minRaise = gameState?.minRaise ?? bigBlind;
  const pot = gameState?.pot ?? 0;
  const isAfk = me?.afk ?? false;

  const isMyTurn =
    !!gameState &&
    !!me &&
    gameState.currentPlayerSeatIndex === me.seatIndex &&
    !me.folded &&
    !me.allIn &&
    gameState.phase !== 'showdown';

  const isSeated = !!me && me.seatIndex >= 0;
  const isShowdown = gameState?.phase === 'showdown';

  const amountToCall = Math.max(0, (gameState?.currentBet ?? 0) - (me?.currentBet ?? 0));
  const canCheck = amountToCall === 0;

  // True when every other seated, non-folded player is already all-in — raising
  // has no one to respond, so the only valid actions are check (if free) or call/fold.
  const allOpponentsAllIn = !!roomState && !!me && me.seatIndex >= 0 &&
    roomState.players
      .filter((p) => p.id !== me.id && p.seatIndex >= 0 && !p.folded)
      .every((p) => p.allIn);

  const raiseMinAdditional = amountToCall + minRaise;
  const raiseMaxAdditional = me?.chips ?? 0;
  // Can raise if going all-in would exceed the current table bet (even below min-raise),
  // but never when all opponents are already all-in.
  const canRaiseAtAll = !allOpponentsAllIn && (me?.chips ?? 0) > 0 && ((me?.chips ?? 0) + (me?.currentBet ?? 0)) > (gameState?.currentBet ?? 0);
  const raiseDisabled = !canRaiseAtAll;
  const sliderMin = Math.min(raiseMinAdditional, raiseMaxAdditional);
  const safeRaiseAmount = Math.min(Math.max(raiseAmount, sliderMin), Math.max(sliderMin, raiseMaxAdditional));

  const presets = [
    { label: 'Min', value: raiseMinAdditional },
    { label: '¼ Pot', value: Math.max(raiseMinAdditional, amountToCall + Math.ceil(pot * 0.25)) },
    { label: '½ Pot', value: Math.max(raiseMinAdditional, amountToCall + Math.ceil(pot * 0.5)) },
    { label: '¾ Pot', value: Math.max(raiseMinAdditional, amountToCall + Math.ceil(pot * 0.75)) },
    { label: 'Pot', value: Math.max(raiseMinAdditional, amountToCall + pot) },
    { label: 'Max', value: raiseMaxAdditional },
  ].map(p => ({ ...p, value: Math.min(p.value, raiseMaxAdditional) }));

  const autoActRef = useRef<() => void>(() => {});
  autoActRef.current = () => {
    if (!socket || !gameState || !me || !isMyTurn) return;
    const atc = Math.max(0, gameState.currentBet - me.currentBet);
    // Only auto-act from the client when check is free.
    // When there's a bet to call, let the server's turn timeout handle it —
    // it will mark the player AFK and fold them server-side.
    if (atc === 0) {
      socket.emit('player-action', { action: 'check' });
      setPreAction(null);
      setRaiseOpen(false);
    }
  };

  useEffect(() => {
    setRaiseAmount(raiseMinAdditional);
    setSelectedPreset(null);
  }, [gameState?.minRaise, gameState?.phase, gameState?.currentPlayerSeatIndex]);

  // Keep the text input in sync with raiseAmount changes from the slider or preset buttons,
  // but only when the text field isn't actively focused (so we don't interrupt typing).
  useEffect(() => {
    if (!raiseInputFocused.current) {
      setRaiseInputText(String(safeRaiseAmount));
    }
  }, [safeRaiseAmount]);

  // Auto-clear pre-selection at the start of every new betting round or new hand
  useEffect(() => {
    setPreAction(null);
  }, [gameState?.phase, gameState?.handNumber]);

  useEffect(() => {
    if (!isMyTurn) { setRaiseOpen(false); }
  }, [isMyTurn]);

  // Reset fold warning only when the actual turn changes (not on transient isMyTurn flickers)
  useEffect(() => {
    setFoldWarning(false);
  }, [gameState?.currentPlayerSeatIndex, gameState?.phase]);

  const isMyTurnRef = useRef(isMyTurn);
  isMyTurnRef.current = isMyTurn;

  // Chime when it's my turn
  useEffect(() => {
    if (!showPing || isAfk) return;
    playChimeSound();
  }, [showPing]);

  // Showdown countdown timer
  useEffect(() => {
    if (showdownIntervalRef.current) clearInterval(showdownIntervalRef.current);
    if (!isShowdown || !handResultTimestamp) {
      setShowdownSecsLeft(SHOWDOWN_DURATION);
      return;
    }
    const tick = () => {
      const elapsed = (Date.now() - handResultTimestamp) / 1000;
      setShowdownSecsLeft(Math.max(0, SHOWDOWN_DURATION - elapsed));
    };
    tick();
    showdownIntervalRef.current = setInterval(tick, 80);
    return () => { if (showdownIntervalRef.current) clearInterval(showdownIntervalRef.current); };
  }, [isShowdown, handResultTimestamp]);

  useEffect(() => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

    if (!gameState || isShowdown) {
      setTimeLeft(TIMER_SECONDS);
      return;
    }

    const currentTurn = gameState.currentPlayerSeatIndex;
    if (prevTurnRef.current !== currentTurn) {
      if (isMyTurnRef.current) {
        setShowPing(true);
        setTimeout(() => setShowPing(false), 2500);
      }
      prevTurnRef.current = currentTurn;
    }

    const deadline = gameState.turnDeadline;
    const tick = () => {
      const remaining = deadline
        ? Math.max(0, (deadline - Date.now()) / 1000)
        : TIMER_SECONDS;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timerIntervalRef.current!);
        // Server handles AFK + auto-fold; client fires as latency safety net
        if (isMyTurnRef.current) autoActRef.current();
      }
    };
    tick();
    timerIntervalRef.current = setInterval(tick, 80);

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [gameState?.currentPlayerSeatIndex, gameState?.phase, gameState?.turnDeadline, isShowdown]);

  // Execute pre-action or AFK-fold when it becomes our turn
  useEffect(() => {
    if (!gameState || !me || !socket || !isMyTurn) return;
    // If AFK, auto-fold immediately as latency safety (server will also handle it)
    if (isAfk) {
      const atc = Math.max(0, gameState.currentBet - me.currentBet);
      socket.emit('player-action', { action: atc === 0 ? 'check' : 'fold' });
      setPreAction(null);
      setRaiseOpen(false);
      return;
    }
    if (!preAction) return;
    const atc = Math.max(0, gameState.currentBet - me.currentBet);
    const chk = atc === 0;
    let action: { action: string; amount?: number } | null = null;
    if (preAction === 'fold') action = { action: chk ? 'check' : 'fold' };
    else if (preAction === 'check' && chk) action = { action: 'check' };
    else if (preAction === 'call' && !chk) action = { action: 'call' };
    else if (preAction === 'raise') {
      // Re-evaluate raise conditions at execution time
      const curMinRaise = gameState.minRaise ?? bigBlind;
      const curRaiseMinAdd = atc + curMinRaise;
      const maxChips = me.chips;
      const canRaiseNow =
        !roomState.players
          .filter(p => p.id !== me.id && p.seatIndex >= 0 && !p.folded)
          .every(p => p.allIn) &&
        maxChips > 0 &&
        maxChips + me.currentBet > gameState.currentBet;
      if (canRaiseNow) {
        const raiseAdd = Math.min(curRaiseMinAdd, maxChips);
        action = { action: 'raise', amount: me.currentBet + raiseAdd };
      } else {
        // Raise is no longer available — just clear the pre-action
        setPreAction(null);
        return;
      }
    }
    if (action) {
      socket.emit('player-action', action);
      setPreAction(null);
    }
  }, [gameState?.currentPlayerSeatIndex]);

  const emptyBar = <div className="relative shrink-0 z-50 h-11 sm:h-14 border-t border-white/5" style={{ background: 'var(--ui-bottom-bar)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }} />;

  if (!roomState || !gameState || !me || !isSeated) return emptyBar;

  const pendingPhaseAdvance = gameState.pendingPhaseAdvance ?? false;
  const showBar = !pendingPhaseAdvance && (isMyTurn || (!isShowdown && !me.folded && !me.allIn) || isShowdown);
  if (!showBar) return emptyBar;

  const handleAction = (action: string, amount?: number) => {
    if (!socket) return;
    socket.emit('player-action', { action, amount });
    setPreAction(null);
    setRaiseOpen(false);
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
  };

  const handleShowCards = () => socket?.emit('show-cards');

  const timerPct = (timeLeft / TIMER_SECONDS) * 100;
  const timerColor = timeLeft > 8 ? '#00d4ff' : timeLeft > 4 ? '#fbbf24' : '#ef4444';
  const showdownPct = (showdownSecsLeft / SHOWDOWN_DURATION) * 100;

  const showTimerBar = !isShowdown && !!roomState.players.find(
    (p) => p.seatIndex === gameState.currentPlayerSeatIndex && !p.folded && !p.allIn
  );

  return (
    <>
      {/* Your Turn ping */}
      <AnimatePresence>
        {showPing && !isAfk && (
          <motion.div
            key="ping"
            initial={{ opacity: 0, scale: 0.7, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.1, y: -10 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="absolute inset-x-0 top-1/3 flex justify-center items-center pointer-events-none z-40"
          >
            <div
              className="px-8 py-4 rounded-2xl font-black text-2xl uppercase tracking-widest"
              style={{
                background: 'var(--ui-accent-tint)',
                border: '2px solid var(--ui-accent-outline)',
                color: 'var(--ui-accent-text)',
                backdropFilter: 'blur(12px)',
                boxShadow: '0 0 60px var(--ui-accent-tint)',
              }}
            >
              <span className="inline-block animate-pulse mr-3">●</span>
              Your Turn
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom section */}
      <div className="relative shrink-0 z-50" style={{ background: 'var(--ui-bottom-bar)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }}>

        {/* Betting timer bar */}
        {showTimerBar && isMyTurn && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/5">
            <div
              className="h-full"
              style={{ width: `${timerPct}%`, background: timerColor }}
            />
          </div>
        )}

        {/* Showdown countdown bar */}
        {isShowdown && handResultTimestamp && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/5">
            <div
              className="h-full"
              style={{ width: `${showdownPct}%`, background: '#7c3aed' }}
            />
          </div>
        )}

        {/* Raise slider panel */}
        <AnimatePresence>
          {raiseOpen && isMyTurn && !raiseDisabled && (
            <motion.div
              key="raise-panel"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full left-0 right-0 px-4 py-3 border-t border-x border-white/10"
              style={{ background: 'var(--ui-panel-deep)', zIndex: 60 }}
            >
              {/* Pot + stack info */}
              <div className="flex items-center justify-between text-[10px] font-mono mb-2 pb-2 border-b border-white/8">
                <span style={{ color: 'var(--ui-text-dim)' }}>Pot <span style={{ color: 'var(--ui-text)', fontWeight: 'bold' }}>${pot.toLocaleString()}</span></span>
                <span style={{ color: 'var(--ui-text-dim)' }}>Stack <span style={{ color: 'var(--ui-text)', fontWeight: 'bold' }}>${(me?.chips ?? 0).toLocaleString()}</span></span>
              </div>
              <div className="flex gap-1.5 mb-2.5 flex-wrap">
                {presets.map((p) => {
                  const isActive = selectedPreset === p.label;
                  return (
                    <button
                      key={p.label}
                      onClick={() => { setRaiseAmount(p.value); setSelectedPreset(p.label); }}
                      className={cn(
                        'h-6 px-2 rounded text-[10px] font-bold border transition-colors',
                        isActive
                          ? 'bg-purple-600/40 border-purple-500/60 text-purple-200'
                          : 'bg-white/5 border-white/10 text-white/40 hover:text-white/70 hover:border-white/20'
                      )}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[10px] text-white/35 font-mono mb-1.5">
                <span>min +${minRaise.toLocaleString()}</span>
                <span>max +${(raiseMaxAdditional - amountToCall).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={sliderMin}
                  max={Math.max(sliderMin, raiseMaxAdditional)}
                  step={Math.max(1, Math.floor(bigBlind / 2))}
                  value={safeRaiseAmount}
                  onChange={(e) => { setRaiseAmount(Number(e.target.value)); setSelectedPreset(null); }}
                  className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(90deg, #7c3aed ${Math.round(((safeRaiseAmount - raiseMinAdditional) / Math.max(raiseMaxAdditional - raiseMinAdditional, 1)) * 100)}%, var(--ui-slider-track) 0%)`,
                    accentColor: '#7c3aed',
                  }}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={raiseInputText}
                  onFocus={() => { raiseInputFocused.current = true; }}
                  onBlur={() => {
                    raiseInputFocused.current = false;
                    const parsed = parseInt(raiseInputText, 10);
                    const clamped = isNaN(parsed) ? sliderMin : Math.max(sliderMin, Math.min(raiseMaxAdditional, parsed));
                    setRaiseAmount(clamped);
                    setRaiseInputText(String(clamped));
                    setSelectedPreset(null);
                  }}
                  onChange={(e) => {
                    // Strip everything except digits — no decimals, no minus signs
                    const digits = e.target.value.replace(/[^0-9]/g, '');
                    setRaiseInputText(digits);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="w-20 text-center text-xs font-mono font-bold bg-white/5 border border-white/15 rounded px-1.5 py-1 text-white focus:border-purple-500/60 focus:outline-none"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom action bar */}
        <div className="relative h-11 sm:h-14 flex items-center justify-center gap-1 sm:gap-3 px-2 sm:px-4 border-t border-white/8">

          {/* Pause button — host only, visible while game is playing */}
          {isHost && isPlaying && (
            <button
              onClick={() => {
                if (pendingPause) return;
                playClickSound();
                socket?.emit('pause-game');
                toast({
                  title: 'Pause queued',
                  description: 'The game will be paused after this hand.',
                  duration: 4000,
                });
              }}
              title={pendingPause ? 'Pause queued' : 'Pause after this hand'}
              className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-lg transition-all shrink-0"
              style={{
                background: pendingPause ? 'rgba(251,191,36,0.18)' : 'var(--ui-btn-ghost-bg)',
                border: pendingPause ? '1px solid rgba(251,191,36,0.45)' : `1px solid var(--ui-btn-ghost-border)`,
                color: pendingPause ? '#fbbf24' : 'var(--ui-text-icon)',
              }}
            >
              {/* Pause icon — two vertical bars */}
              <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
                <rect x="0" y="0" width="3.5" height="12" rx="1" />
                <rect x="6.5" y="0" width="3.5" height="12" rx="1" />
              </svg>
            </button>
          )}

          {/* ── AFK indicator bar ── */}
          {isAfk && (
            <span className="text-xs sm:text-sm text-orange-400/70 italic">You're away — return using the Away button above</span>
          )}

          {/* ── ACTIVE TURN ── */}
          {isMyTurn && !isShowdown && !isAfk && (
            <>
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />

              {foldWarning ? (
                <>
                  <span className="text-[9px] sm:text-[13px] text-yellow-400/80 shrink-0 leading-tight">Chk free<br className="sm:hidden"/>— fold?</span>
                  <button
                    onClick={() => { playClickSound(); setFoldWarning(false); handleAction('fold'); }}
                    className="h-6 sm:h-9 px-2 sm:px-4 rounded text-[10px] sm:text-[13px] font-bold border border-red-500/50 text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors shrink-0"
                  >
                    Yes, Fold
                  </button>
                  <button
                    onClick={() => { playClickSound(); setFoldWarning(false); }}
                    className="h-6 sm:h-9 px-2 sm:px-4 rounded text-[10px] sm:text-[13px] font-bold border border-white/15 text-white/50 hover:text-white/80 transition-colors shrink-0"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  onClick={() => { playClickSound(); if (canCheck) { setFoldWarning(true); } else { handleAction('fold'); } }}
                  className="h-6 sm:h-9 px-2 sm:px-4 rounded text-[10px] sm:text-[13px] font-bold border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                >
                  Fold
                </button>
              )}

              <button
                onClick={() => { playClickSound(); handleAction(canCheck ? 'check' : 'call'); }}
                className="h-6 sm:h-9 px-2 sm:px-5 rounded-lg text-[10px] sm:text-[13px] font-bold transition-colors shrink-0"
                style={{ background: 'linear-gradient(135deg,#00d4ff,#0ea5e9)', color: '#000' }}
              >
                {canCheck ? 'Check' : <><span className="sm:hidden">Call</span><span className="hidden sm:inline">Call ${amountToCall.toLocaleString()}</span></>}
              </button>

              {!raiseDisabled && (
                <button
                  onClick={() => {
                    playClickSound();
                    if (raiseOpen) {
                      handleAction('raise', (me.currentBet) + safeRaiseAmount);
                    } else {
                      setRaiseOpen(true);
                    }
                  }}
                  className="h-6 sm:h-9 px-2 sm:px-4 rounded text-[10px] sm:text-[13px] font-bold transition-colors border shrink-0"
                  style={{
                    background: raiseOpen ? 'linear-gradient(135deg,#7c3aed,#6d28d9)' : 'var(--ui-raise-bg)',
                    borderColor: 'var(--ui-raise-border)',
                    color: raiseOpen ? '#fff' : 'var(--ui-raise-text)',
                  }}
                >
                  {raiseOpen ? <><span className="sm:hidden">✓</span><span className="hidden sm:inline">+${(safeRaiseAmount - amountToCall).toLocaleString()} ✓</span></> : 'Raise ↑'}
                </button>
              )}

              {raiseOpen && (
                <button
                  onClick={() => { playClickSound(); setRaiseOpen(false); }}
                  className="h-6 w-6 sm:h-9 sm:w-9 flex items-center justify-center rounded text-white/30 hover:text-white/60 text-[10px] sm:text-[13px] shrink-0"
                >
                  ✕
                </button>
              )}

              <span
                className="ml-0.5 sm:ml-1 text-[10px] sm:text-[14px] font-mono font-bold shrink-0 tabular-nums"
                style={{ color: timerColor }}
              >
                {Math.ceil(timeLeft)}s
              </span>

            </>
          )}

          {/* ── WAITING (pre-actions) ── */}
          {!isMyTurn && !isShowdown && me && !me.folded && !me.allIn && !me.hasActed && !isAfk && (
            <>
              <span className="hidden sm:inline text-[11px] text-white/25 uppercase tracking-widest shrink-0">Pre:</span>
              {(['fold', canCheck ? 'check' : 'call'] as const).map((id) => {
                const isFold = id === 'fold';
                const label = isFold
                  ? (canCheck ? 'Check/Fold' : 'Fold')
                  : canCheck ? 'Check' : `Call $${amountToCall.toLocaleString()}`;
                const mobileLabel = isFold
                  ? (canCheck ? 'Chk/Fold' : 'Fold')
                  : canCheck ? 'Check' : 'Call';
                const active = preAction === id || (id !== 'fold' && ((canCheck && preAction === 'check') || (!canCheck && preAction === 'call')));
                return (
                  <button
                    key={id}
                    onClick={() => setPreAction(active ? null : (id === 'fold' ? 'fold' : canCheck ? 'check' : 'call'))}
                    className={cn(
                      'h-6 sm:h-9 px-2 sm:px-4 rounded text-[10px] sm:text-[13px] font-bold border transition-colors shrink-0',
                      active
                        ? id === 'fold'
                          ? 'bg-red-500/20 border-red-500/50 text-red-300'
                          : 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                        : 'bg-white/5 border-white/10 text-white/40 hover:text-white/70'
                    )}
                  >
                    {active ? '✓ ' : ''}<span className="sm:hidden">{mobileLabel}</span><span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
              {!raiseDisabled && (
                <button
                  onClick={() => setPreAction(preAction === 'raise' ? null : 'raise')}
                  className={cn(
                    'h-6 sm:h-9 px-2 sm:px-4 rounded text-[10px] sm:text-[13px] font-bold border transition-colors shrink-0',
                    preAction === 'raise'
                      ? 'bg-purple-600/20 border-purple-500/50 text-purple-300'
                      : 'bg-white/5 border-white/10 text-white/40 hover:text-white/70'
                  )}
                >
                  {preAction === 'raise' ? '✓ ' : ''}<span className="sm:hidden">Raise</span><span className="hidden sm:inline">Raise ${minRaise.toLocaleString()}</span>
                </button>
              )}
            </>
          )}

          {/* ── FOLDED mid-hand ── */}
          {!isMyTurn && !isShowdown && me?.folded && (
            <span className="text-[11px] sm:text-[13px] text-white/25 italic">You folded — watching…</span>
          )}

          {/* ── ALL-IN waiting ── */}
          {!isShowdown && me?.allIn && !me?.folded && (
            <span className="text-[11px] sm:text-[13px] text-yellow-400/60 italic">All-in — waiting…</span>
          )}

          {/* ── SHOWDOWN ── */}
          {isShowdown && me && !me.folded && !me.showCards && (
            <button
              onClick={() => { playClickSound(); handleShowCards(); }}
              className="h-6 sm:h-8 px-2.5 sm:px-5 rounded-lg text-[10px] sm:text-[12px] font-bold shrink-0"
              style={{ background: 'linear-gradient(135deg,#00d4ff,#0ea5e9)', color: '#000' }}
            >
              Show Cards
            </button>
          )}

          {isShowdown && handResultTimestamp && (
            <span className="text-[10px] sm:text-[12px] font-mono font-bold shrink-0 tabular-nums" style={{ color: '#a78bfa' }}>
              Next in {Math.ceil(showdownSecsLeft)}s
            </span>
          )}

          {isShowdown && me?.folded && !me.showCards && (
            <button
              onClick={() => { playClickSound(); socket?.emit('show-cards'); }}
              className="h-6 sm:h-8 px-2.5 sm:px-5 rounded-lg text-[10px] sm:text-[12px] font-bold shrink-0 border border-white/20 text-white/50 hover:text-white/80 hover:border-white/35 transition-colors"
            >
              Show Cards
            </button>
          )}
        </div>
      </div>
    </>
  );
}
